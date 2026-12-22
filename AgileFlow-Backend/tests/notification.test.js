const test = require('node:test');
const assert = require('node:assert/strict');
const { createNotificationService } = require('../src/services/notificationService');

function repositoryFixture() {
  const rows = [];
  const prefs = new Map();
  let nextId = 1;
  return {
    rows,
    async findPreferences(userId) { return prefs.get(Number(userId)) || null; },
    async createDefaultPreferences(userId) {
      const value = { user_id: Number(userId), task_assignments: 1, comments: 1, join_requests: 1, task_status_changes: 1, chat_messages: 1 };
      prefs.set(Number(userId), value);
      return value;
    },
    async updatePreferences(userId, fields) {
      const current = (await this.findPreferences(userId)) || (await this.createDefaultPreferences(userId));
      const columns = { taskAssignments: 'task_assignments', comments: 'comments', joinRequests: 'join_requests', taskStatusChanges: 'task_status_changes', chatMessages: 'chat_messages' };
      Object.entries(fields).forEach(([key, value]) => { current[columns[key]] = value ? 1 : 0; });
      return current;
    },
    async createNotification(input) {
      if (rows.some((row) => row.dedupe_key === input.dedupeKey)) return null;
      const row = { id: nextId++, recipient_user_id: Number(input.recipientUserId), notification_type: input.type, title: input.title, message: input.message, related_type: input.relatedType || null, related_id: input.relatedId || null, workspace_id: input.workspaceId || null, project_id: input.projectId || null, task_id: input.taskId || null, conversation_id: input.conversationId || null, read_at: null, created_at: '2026-12-21 12:00:00', dedupe_key: input.dedupeKey };
      rows.push(row);
      return row;
    },
    async listNotifications(userId, { limit, beforeId, type, unread }) {
      return rows.filter((row) => row.recipient_user_id === Number(userId) && (!beforeId || row.id < beforeId) && (!type || row.notification_type === type) && (!unread || !row.read_at)).sort((a, b) => b.id - a.id).slice(0, limit + 1);
    },
    async unreadCount(userId) { return rows.filter((row) => row.recipient_user_id === Number(userId) && !row.read_at).length; },
    async markRead(userId, id) { const row = rows.find((item) => item.id === Number(id) && item.recipient_user_id === Number(userId)); if (!row) return 0; row.read_at = '2026-12-21 12:01:00'; return 1; },
    async markAllRead(userId) { let count = 0; rows.forEach((row) => { if (row.recipient_user_id === Number(userId) && !row.read_at) { row.read_at = '2026-12-21 12:01:00'; count += 1; } }); return count; },
    async listActivePushTokens() { return []; },
  };
}

test('notification service persists, deduplicates, delivers and isolates notifications', async () => {
  const repository = repositoryFixture();
  const delivered = [];
  const service = createNotificationService({ repository, push: null, realtime: (notification) => delivered.push(notification) });
  const input = { recipientUserId: 2, type: 'task_assigned', title: 'Task assigned', message: 'A task was assigned to you', relatedType: 'task', relatedId: 9, workspaceId: 3, projectId: 4, taskId: 9, dedupeKey: 'task-assigned:9:2' };

  const created = await service.createNotification(input);
  assert.equal(created.recipientUserId, 2);
  assert.equal(created.taskId, 9);
  assert.equal(delivered.length, 1);
  assert.equal(await service.createNotification(input), null);
  assert.equal((await service.unreadCount(2)).count, 1);
  assert.equal((await service.list(1)).notifications.length, 0);
  assert.equal((await service.list(2)).notifications.length, 1);
  await service.markRead(2, created.id);
  assert.equal((await service.unreadCount(2)).count, 0);
});

test('notification preferences suppress optional notification types', async () => {
  const repository = repositoryFixture();
  const service = createNotificationService({ repository, push: null });
  await service.preferences(7);
  await service.updatePreferences(7, { comments: false });
  const result = await service.createNotification({ recipientUserId: 7, type: 'comment_added', title: 'Comment', message: 'New comment', dedupeKey: 'comment:1:7' });
  assert.equal(result, null);
  assert.equal((await service.list(7)).notifications.length, 0);
});

test('read-all only changes the authenticated recipient collection', async () => {
  const repository = repositoryFixture();
  const service = createNotificationService({ repository, push: null });
  await service.createNotification({ recipientUserId: 10, type: 'chat_message_received', title: 'Chat', message: 'Hello', dedupeKey: 'chat:1:10' });
  await service.createNotification({ recipientUserId: 11, type: 'chat_message_received', title: 'Chat', message: 'Hello', dedupeKey: 'chat:1:11' });
  await service.markAllRead(10);
  assert.equal((await service.unreadCount(10)).count, 0);
  assert.equal((await service.unreadCount(11)).count, 1);
});
