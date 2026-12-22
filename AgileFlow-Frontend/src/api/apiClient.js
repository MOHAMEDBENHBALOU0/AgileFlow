import { API_BASE_URL } from '../config/env';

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

export function createApiClient({ getToken, onUnauthorized, fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  const baseUrl = API_BASE_URL.replace(/\/$/, '');

  // React Native's FormData implementation can come from a different realm
  // than the global constructor. Detect its appendable shape as well so the
  // body is never accidentally JSON-stringified into an empty upload.
  const isFormData = (body) => Boolean(body && typeof body.append === 'function'
    && ((typeof FormData !== 'undefined' && body instanceof FormData) || body.constructor?.name === 'FormData'));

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
      const formDataBody = isFormData(body);
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body === undefined || formDataBody ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : (formDataBody ? body : JSON.stringify(body)),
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
      throw new ApiError('Unable to reach AgileFlow. Check that the backend is running and the device can access it.', {
        code: 'NETWORK_ERROR',
        cause: error,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  async function requestBinary(path, { method = 'GET', headers = {}, signal } = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const token = getToken ? await getToken() : null;

    try {
      const response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: '*/*',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        signal: signal || controller.signal,
      });

      if (!response.ok) {
        const contentType = response.headers?.get?.('content-type') || '';
        const payload = contentType.includes('application/json')
          ? await response.json()
          : await response.text();
        await handleErrorResponse(response, payload);
      }

      const disposition = response.headers?.get?.('content-disposition') || '';
      const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const quotedName = disposition.match(/filename="([^"]+)"/i)?.[1];
      const plainName = disposition.match(/filename=([^;]+)/i)?.[1];
      let fileName = encodedName || quotedName || plainName || 'download';
      try { fileName = decodeURIComponent(fileName); } catch { /* keep the server filename */ }
      return {
        blob: await response.blob(),
        fileName,
        mimeType: response.headers?.get?.('content-type') || 'application/octet-stream',
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error?.name === 'AbortError') {
        throw new ApiError('The request timed out. Check your connection and try again.', { code: 'TIMEOUT', cause: error });
      }
      throw new ApiError('Unable to reach AgileFlow. Check that the backend is running and the device can access it.', {
        code: 'NETWORK_ERROR',
        cause: error,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    request,
    getAuthToken: () => (getToken ? getToken() : null),
    register: (data) => request('/auth/register', { method: 'POST', body: data }),
    verifyEmail: (token) => request('/auth/verify-email', { method: 'POST', body: { token } }),
    resendVerification: (email) => request('/auth/resend-verification', { method: 'POST', body: { email } }),
    login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
    forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
    resetPassword: (token, password, confirmPassword) => request('/auth/reset-password', {
      method: 'POST',
      body: { token, password, confirmPassword },
    }),
    listWorkspaces: () => request('/workspaces'),
    createWorkspace: (data) => request('/workspaces', { method: 'POST', body: data }),
    getWorkspace: (workspaceId) => request(`/workspaces/${Number(workspaceId)}`),
    updateWorkspace: (workspaceId, data) => request(`/workspaces/${Number(workspaceId)}`, {
      method: 'PATCH',
      body: data,
    }),
    uploadWorkspaceImage: (workspaceId, formData) => request(`/workspaces/${Number(workspaceId)}/image`, { method: 'POST', body: formData }),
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
    uploadProjectImage: (workspaceId, projectId, formData) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/image`, { method: 'POST', body: formData }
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
    uploadTaskAttachment: (workspaceId, projectId, taskId, formData) => request(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments`,
      { method: 'POST', body: formData }
    ),
    downloadTaskAttachment: (workspaceId, projectId, taskId, attachmentId) => requestBinary(
      `/workspaces/${Number(workspaceId)}/projects/${Number(projectId)}/tasks/${Number(taskId)}/attachments/${Number(attachmentId)}/download`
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
