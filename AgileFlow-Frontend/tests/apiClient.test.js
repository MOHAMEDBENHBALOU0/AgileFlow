import { ApiError, createApiClient } from '../src/api/apiClient';

function response(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  };
}

describe('api client', () => {
  test('sends JSON and the Bearer token and parses JSON responses', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { ok: true }));
    const client = createApiClient({ getToken: () => 'jwt-token', fetchImpl });

    await expect(client.request('/protected', { method: 'POST', body: { value: 1 } })).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('/protected'), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ value: 1 }),
      headers: expect.objectContaining({ Authorization: 'Bearer jwt-token', 'Content-Type': 'application/json' }),
    }));
  });

  test('normalizes backend validation errors', async () => {
    const client = createApiClient({ fetchImpl: jest.fn().mockResolvedValue(response(422, {
      error: 'Validation failed',
      code: 'INVALID_EMAIL',
      fields: [{ path: 'email', message: 'A valid email is required' }],
    })) });

    await expect(client.request('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 422,
      code: 'INVALID_EMAIL',
      fields: [{ path: 'email' }],
    });
  });

  test('clears authentication on a 401 response', async () => {
    const onUnauthorized = jest.fn();
    const client = createApiClient({
      getToken: () => 'expired-token',
      onUnauthorized,
      fetchImpl: jest.fn().mockResolvedValue(response(401, { error: 'Invalid or expired token' })),
    });

    await expect(client.request('/protected')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test('uses numeric workspace/project routes for C2 operations', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { projects: [] }));
    const client = createApiClient({ fetchImpl });

    await client.listProjects('7');
    expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('/workspaces/7/projects'), expect.objectContaining({ method: 'GET' }));

    await client.updateProject('7', '21', { status: 'active' });
    expect(fetchImpl).toHaveBeenLastCalledWith(expect.stringContaining('/workspaces/7/projects/21'), expect.objectContaining({
      method: 'PATCH', body: JSON.stringify({ status: 'active' }),
    }));
  });

  test('uses numeric task routes and JSON comment payloads for C3', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { message: 'ok' }));
    const client = createApiClient({ fetchImpl });
    await client.updateTaskStatus(7, 9, 4, 'Done');
    await client.addTaskComment(7, 9, 4, 'Hello');
    expect(fetchImpl).toHaveBeenLastCalledWith(expect.stringContaining('/workspaces/7/projects/9/tasks/4/comments'), expect.objectContaining({ method: 'POST', body: JSON.stringify({ body: 'Hello' }) }));
  });

  test('deletes attachments and workspaces and reads the current user', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { message: 'ok' }));
    const client = createApiClient({ getToken: () => 'jwt-token', fetchImpl });
    await client.deleteTaskAttachment(7, 9, 4, 8);
    await client.deleteWorkspace('7');
    await client.getProfile();
    expect(fetchImpl.mock.calls.map(([url, options]) => [url.split('/api')[1], options.method])).toEqual([
      ['/workspaces/7/projects/9/tasks/4/attachments/8', 'DELETE'], ['/workspaces/7', 'DELETE'], ['/users/me', 'GET'],
    ]);
    expect(fetchImpl.mock.calls[1][1].headers.Authorization).toBe('Bearer jwt-token');
  });

  test('uses C4 sprint routes and retrospective contract', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { ok: true }));
    const client = createApiClient({ fetchImpl });
    await client.createSprint(7, 9, { name: 'Sprint 1', start_date: '2026-12-01', end_date: '2026-12-07', duration_weeks: 1, status: 'Active' });
    expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('/workspaces/7/projects/9/sprints'), expect.objectContaining({ method: 'POST' }));
    await client.updateSprintRetrospective('7', '9', '5', 'General note');
    expect(fetchImpl).toHaveBeenLastCalledWith(expect.stringContaining('/workspaces/7/projects/9/sprints/5/retrospective'), expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ retrospective_note: 'General note' }) }));
  });

  test('uses notification list, read state, preference and push-token routes', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { notifications: [] }));
    const client = createApiClient({ getToken: () => 'jwt-token', fetchImpl });
    await client.listNotifications({ limit: 20, unread: true });
    await client.getUnreadNotificationCount();
    await client.markNotificationRead(8);
    await client.markAllNotificationsRead();
    await client.getNotificationPreferences();
    await client.updateNotificationPreferences({ comments: false });
    await client.registerPushToken('ExponentPushToken[test]', 'android');
    await client.unregisterPushToken('ExponentPushToken[test]');
    expect(fetchImpl.mock.calls.map(([url, options]) => `${options.method}:${url}`)).toEqual([
      expect.stringContaining('GET:'), expect.stringContaining('GET:'), expect.stringContaining('PATCH:'), expect.stringContaining('PATCH:'),
      expect.stringContaining('GET:'), expect.stringContaining('PATCH:'), expect.stringContaining('POST:'), expect.stringContaining('DELETE:'),
    ]);
    expect(fetchImpl.mock.calls[0][0]).toContain('/notifications?limit=20&unread=true');
    expect(fetchImpl.mock.calls[5][1].body).toBe(JSON.stringify({ comments: false }));
  });

  test('uses authenticated chat routes with numeric IDs and message payloads', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(response(200, { conversations: [] }));
    const client = createApiClient({ getToken: () => 'chat-token', fetchImpl });
    await client.listChatConversations('7');
    await client.getGroupConversation('7');
    await client.getPrivateConversation('7', '3');
    await client.listChatMessages('7', '12', { limit: 20, before: 8 });
    await client.sendChatMessage('7', '12', 'Hello');
    expect(fetchImpl).toHaveBeenLastCalledWith(expect.stringContaining('/workspaces/7/chat/conversations/12/messages'), expect.objectContaining({ method: 'POST', body: JSON.stringify({ content: 'Hello' }), headers: expect.objectContaining({ Authorization: 'Bearer chat-token' }) }));
  });

  test('turns network failures and aborts into consistent errors', async () => {
    const networkClient = createApiClient({ fetchImpl: jest.fn().mockRejectedValue(new Error('offline')) });
    await expect(networkClient.request('/health')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    const timeoutClient = createApiClient({
      timeoutMs: 1,
      fetchImpl: jest.fn((_, options) => new Promise((resolve, reject) => {
        options.signal.addEventListener('abort', () => reject({ name: 'AbortError' }));
      })),
    });
    await expect(timeoutClient.request('/slow')).rejects.toMatchObject({ code: 'TIMEOUT' });
  });
});
