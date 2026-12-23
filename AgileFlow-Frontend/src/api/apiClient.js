import { API_BASE_URL } from '../config/env';
import * as fileTransfer from './fileTransfer';
import { isPhoneOffline } from '../services/networkStatus';

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, fields = [], cause = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
    this.cause = cause;
  }
}

export function createApiClient({ getToken, onUnauthorized, fetchImpl = fetch, transfer = fileTransfer, isOffline = isPhoneOffline, timeoutMs = 15000 } = {}) {
  const baseUrl = API_BASE_URL.replace(/\/$/, '');

  const getErrorMessage = (payload) => typeof payload === 'object' && payload?.error
    ? payload.error
    : 'The request could not be completed';

  const handleErrorResponse = async (response, payload) => {
    if (response.status === 401 && onUnauthorized) await onUnauthorized();
    throw new ApiError(getErrorMessage(payload), {
      status: response.status,
      code: typeof payload === 'object' ? payload.code : null,
      fields: typeof payload === 'object' && Array.isArray(payload.fields) ? payload.fields : [],
    });
  };

  async function request(path, { method = 'GET', body, headers = {}, signal } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const token = getToken ? await getToken() : null;

    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: signal || controller.signal,
      });

      const contentType = response.headers?.get?.('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        await handleErrorResponse(response, payload);
      }

      return payload;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error?.name === 'AbortError') {
        throw new ApiError('The request timed out. Check your connection and try again.', { code: 'TIMEOUT', cause: error });
      }
      throw new ApiError('Unable to reach AgileFlow. Check your connection and try again.', {
        code: 'NETWORK_ERROR',
        cause: error,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  async function isServerReachable() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      return (await fetchImpl(`${baseUrl}/health`, { signal: controller.signal })).ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  // The native layer reports every failure as plain text, so the actual cause is worked out here.
  async function explainTransferFailure(error, action) {
    if (error?.code === 'FILE_UNAVAILABLE') return [error.code, error.message];
    if (/Missing '\w+' permission|does not exist/i.test(error?.message || '')) return ['FILE_UNAVAILABLE', 'The phone did not allow AgileFlow to read this file. Choose it again.'];
    if (await isOffline()) return ['OFFLINE', 'Your phone is not connected to a network. Connect it and try again.'];
    if (await isServerReachable()) return ['TRANSFER_INTERRUPTED', `The ${action} was interrupted. AgileFlow is still reachable, so try again.`];
    return ['SERVER_UNREACHABLE', 'AgileFlow does not answer. Check your connection and try again in a moment.'];
  }

  // Files go through the native transfer, which streams them and reports progress.
  async function transferFile(action, path, run) {
    const token = getToken ? await getToken() : null;
    try {
      return await run(token ? { Authorization: `Bearer ${token}` } : {});
    } catch (error) {
      let failure = error;
      if (!(error instanceof ApiError)) {
        const [code, message] = await explainTransferFailure(error, action);
        failure = new ApiError(message, { code, cause: error });
      }
      // Shown in the Expo terminal. Never add the headers here: they hold the session token.
      if (__DEV__) console.log(`[AgileFlow] ${action} failed`, { baseUrl, path, status: failure.status, code: failure.code, reason: failure.cause?.cause?.message || failure.cause?.message || failure.message });
      throw failure;
    }
  }

  const uploadRefusals = {
    401: 'Your session has expired. Sign in again.',
    403: 'You do not have permission to upload files here.',
    413: 'This file is too large for the server.',
  };

  const uploadFile = (path, fieldName, file, { onProgress, parameters } = {}) => transferFile('upload', path, async (headers) => {
    const response = await transfer.sendFile(`${baseUrl}${path}`, {
      file, fieldName, parameters, onProgress, headers: { Accept: 'application/json', ...headers },
    });
    let payload = response.body;
    try { payload = JSON.parse(response.body); } catch { /* not JSON, for example an error page of a proxy */ }
    if (response.status < 200 || response.status > 299) {
      const message = response.status >= 500 ? 'The server could not save this file. Try again.' : uploadRefusals[response.status];
      await handleErrorResponse(response, message ? { ...(typeof payload === 'object' ? payload : null), error: message } : payload);
    }
    return payload;
  });

  const downloadFile = (path, fileName, { onProgress } = {}) => transferFile('download', path, async (headers) => {
    try {
      return await transfer.receiveFile(`${baseUrl}${path}`, { fileName, onProgress, headers });
    } catch (error) {
      if (!error?.status) throw error;
      const message = { 401: 'Your session has expired. Sign in again.', 403: 'You do not have access to this file.', 404: 'This file is no longer on the server.' }[error.status];
      return handleErrorResponse(error, { error: message || 'The server could not send this file. Try again.' });
    }
  });

  return {
    request,
    getAuthToken: () => (getToken ? getToken() : null),
    register: (data) => request('/auth/register', { method: 'POST', body: data }),
    verifyEmail: (email, code) => request('/auth/verify-email', { method: 'POST', body: { email, code } }),
    resendVerification: (email) => request('/auth/resend-verification', { method: 'POST', body: { email } }),
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
    resetPassword: (email, code, password, confirmPassword) => request('/auth/reset-password', {
      method: 'POST',
      body: { email, code, password, confirmPassword },
    }),
    getProfile: () => request('/users/me'),
    uploadAvatar: (file, options) => uploadFile('/users/me/avatar', 'image', file, options),
    listWorkspaces: () => request('/workspaces'),
    createWorkspace: (data) => request('/workspaces', { method: 'POST', body: data }),
    getWorkspace: (workspaceId) => request(`/workspaces/${Number(workspaceId)}`),
    updateWorkspace: (workspaceId, data) => request(`/workspaces/${Number(workspaceId)}`, {
      method: 'PATCH',
      body: data,
    }),
    deleteWorkspace: (workspaceId) => request(`/workspaces/${Number(workspaceId)}`, { method: 'DELETE' }),
    uploadWorkspaceImage: (workspaceId, file, options) => uploadFile(`/workspaces/${Number(workspaceId)}/image`, 'image', file, options),
    listWorkspaceMembers: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/members`),
    updateWorkspaceMemberRole: (workspaceId, memberId, role) => request(
      `/workspaces/${Number(workspaceId)}/members/${Number(memberId)}/role`,
      { method: 'PATCH', body: { role } }
    ),
    removeWorkspaceMember: (workspaceId, memberId) => request(
      `/workspaces/${Number(workspaceId)}/members/${Number(memberId)}`,
      { method: 'DELETE' }
    ),
    listJoinCodes: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/join-codes`),
    createJoinCode: (workspaceId, data = {}) => request(`/workspaces/${Number(workspaceId)}/join-codes`, {
      method: 'POST', body: { maxUses: Number(data.maxUses || 100), expiresAt: data.expiresAt || null },
    }),
    deactivateJoinCode: (workspaceId, joinCodeId) => request(
      `/workspaces/${Number(workspaceId)}/join-codes/${Number(joinCodeId)}/deactivate`, { method: 'POST' }
    ),
    submitJoinRequest: (joinCode) => request('/workspaces/join-requests', {
      method: 'POST',
      body: { joinCode },
    }),
    listJoinRequests: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/join-requests`),
    decideJoinRequest: (workspaceId, requestId, decision) => request(
      `/workspaces/${Number(workspaceId)}/join-requests/${Number(requestId)}/decision`,
      { method: 'POST', body: { decision } }
    ),
    listProjects: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/projects`),
    getProject: (workspaceId, projectId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}`
    ),
    createProject: (workspaceId, data) => request(`/workspaces/${Number(workspaceId)}/projects`, {
      method: 'POST',
      body: data,
    }),
    updateProject: (workspaceId, projectId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}`,
      { method: 'PATCH', body: data }
    ),
    uploadProjectImage: (workspaceId, projectId, file, options) => uploadFile(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/image`, 'image', file, options
    ),
    listTasks: (workspaceId, projectId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks`
    ),
    getTask: (workspaceId, projectId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}`
    ),
    createTask: (workspaceId, projectId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks`,
      { method: 'POST', body: data }
    ),
    updateTask: (workspaceId, projectId, taskId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}`,
      { method: 'PATCH', body: data }
    ),
    updateTaskStatus: (workspaceId, projectId, taskId, status) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}`,
      { method: 'PATCH', body: { status } }
    ),
    deleteTask: (workspaceId, projectId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}`,
      { method: 'DELETE' }
    ),
    listTaskComments: (workspaceId, projectId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/comments`
    ),
    addTaskComment: (workspaceId, projectId, taskId, body) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/comments`,
      { method: 'POST', body: { body } }
    ),
    listTaskAttachments: (workspaceId, projectId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments`
    ),
    addTaskAttachment: (workspaceId, projectId, taskId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments`,
      { method: 'POST', body: data }
    ),
    // The uploaded copy has a generated name, so the real one travels beside it.
    uploadTaskAttachment: (workspaceId, projectId, taskId, file, options) => uploadFile(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments`,
      'file', file, { ...options, parameters: { file_name: file.name } }
    ),
    downloadTaskAttachment: (workspaceId, projectId, taskId, attachmentId, fileName, options) => downloadFile(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments/${Number(attachmentId)}/download`,
      fileName, options
    ),
    deleteTaskAttachment: (workspaceId, projectId, taskId, attachmentId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments/${Number(attachmentId)}`,
      { method: 'DELETE' }
    ),
    listChatConversations: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/chat/conversations`),
    getGroupConversation: (workspaceId) => request(`/workspaces/${Number(workspaceId)}/chat/conversations/group`),
    getPrivateConversation: (workspaceId, userId) => request(`/workspaces/${Number(workspaceId)}/chat/conversations/private`, {
      method: 'POST', body: { user_id: Number(userId) },
    }),
    getChatConversation: (workspaceId, conversationId) => request(`/workspaces/${Number(workspaceId)}/chat/conversations/${Number(conversationId)}`),
    listChatMessages: (workspaceId, conversationId, { limit = 50, before } = {}) => request(
      `/workspaces/${Number(workspaceId)}/chat/conversations/${Number(conversationId)}/messages?limit=${Number(limit)}${before == null ? '' : `&before=${Number(before)}`}`
    ),
    sendChatMessage: (workspaceId, conversationId, content) => request(
      `/workspaces/${Number(workspaceId)}/chat/conversations/${Number(conversationId)}/messages`,
      { method: 'POST', body: { content } }
    ),
    listNotifications: ({ limit = 30, before, unread, type } = {}) => request(
      `/notifications?limit=${Number(limit)}${before == null ? '' : `&before=${Number(before)}`}${unread == null ? '' : `&unread=${Boolean(unread)}`}${type ? `&type=${encodeURIComponent(type)}` : ''}`
    ),
    getUnreadNotificationCount: () => request('/notifications/unread-count'),
    markNotificationRead: (notificationId) => request(`/notifications/${Number(notificationId)}/read`, { method: 'PATCH' }),
    markAllNotificationsRead: () => request('/notifications/read-all', { method: 'PATCH' }),
    getNotificationPreferences: () => request('/notifications/preferences'),
    updateNotificationPreferences: (preferences) => request('/notifications/preferences', { method: 'PATCH', body: preferences }),
    registerPushToken: (token, platform) => request('/notifications/push-tokens', { method: 'POST', body: { token, platform } }),
    unregisterPushToken: (token) => request('/notifications/push-tokens', { method: 'DELETE', body: { token } }),
    listSprints: (workspaceId, projectId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints`
    ),
    getScrumStatistics: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/statistics${sprintId ? `?sprintId=${Number(sprintId)}` : ''}`
    ),
    getSprint: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}`
    ),
    createSprint: (workspaceId, projectId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints`,
      { method: 'POST', body: data }
    ),
    updateSprint: (workspaceId, projectId, sprintId, data) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}`,
      { method: 'PATCH', body: data }
    ),
    deleteSprint: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}`,
      { method: 'DELETE' }
    ),
    listSprintTasks: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/tasks`
    ),
    addSprintTask: (workspaceId, projectId, sprintId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/tasks/${Number(taskId)}`,
      { method: 'POST' }
    ),
    removeSprintTask: (workspaceId, projectId, sprintId, taskId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/tasks/${Number(taskId)}`,
      { method: 'DELETE' }
    ),
    getSprintBoard: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/board`
    ),
    getSprintReview: (workspaceId, projectId, sprintId) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/review`
    ),
    updateSprintRetrospective: (workspaceId, projectId, sprintId, retrospectiveNote) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/sprints/${Number(sprintId)}/retrospective`,
      { method: 'PATCH', body: { retrospective_note: retrospectiveNote } }
    ),
  };
}
