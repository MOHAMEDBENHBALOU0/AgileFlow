const { createNotificationRepository } = require('../models/notificationModel');
const { AppError } = require('../utils/appError');
const { createExpoPushDelivery } = require('./expoPushService');

const TYPES = new Set(['task_assigned', 'comment_added', 'join_request_accepted', 'join_request_rejected', 'task_status_changed', 'chat_message_received']);
const PREFERENCE_BY_TYPE = { task_assigned: 'taskAssignments', comment_added: 'comments', join_request_accepted: 'joinRequests', join_request_rejected: 'joinRequests', task_status_changed: 'taskStatusChanges', chat_message_received: 'chatMessages' };

function publicNotification(row) {
  return { id: Number(row.id), recipientUserId: Number(row.recipient_user_id), type: row.notification_type, title: row.title, message: row.message, relatedType: row.related_type, relatedId: row.related_id == null ? null : Number(row.related_id), workspaceId: row.workspace_id == null ? null : Number(row.workspace_id), projectId: row.project_id == null ? null : Number(row.project_id), taskId: row.task_id == null ? null : Number(row.task_id), conversationId: row.conversation_id == null ? null : Number(row.conversation_id), readAt: row.read_at, createdAt: row.created_at };
}

function createNotificationService({ repository = createNotificationRepository(), realtime = () => {}, push = null } = {}) {
  const viewedConversations = new Map();
  let realtimeDelivery = realtime;
  let pushDelivery = push || createExpoPushDelivery({ repository });
  const preferenceCache = new Map();

  async function preferences(userId) {
    let result = await repository.findPreferences(userId);
    if (!result) result = await repository.createDefaultPreferences(userId);
    const value = { taskAssignments: Boolean(result.task_assignments), comments: Boolean(result.comments), joinRequests: Boolean(result.join_requests), taskStatusChanges: Boolean(result.task_status_changes), chatMessages: Boolean(result.chat_messages) };
    preferenceCache.set(Number(userId), value); return value;
  }

  async function createNotification(input) {
    if (!TYPES.has(input.type)) throw new AppError(422, 'Unsupported notification type', 'INVALID_NOTIFICATION_TYPE');
    const preference = PREFERENCE_BY_TYPE[input.type];
    const current = preferenceCache.get(Number(input.recipientUserId)) || await preferences(input.recipientUserId);
    if (current[preference] === false) return null;
    const row = await repository.createNotification({ ...input, dedupeKey: input.dedupeKey || `${input.type}:${input.relatedType || 'none'}:${input.relatedId || 'none'}:${input.recipientUserId}` });
    if (!row) return null;
    const notification = publicNotification(row);
    try { await realtimeDelivery(notification); } catch { /* real-time delivery must not affect persistence */ }
    const viewKey = `${notification.recipientUserId}:${notification.conversationId || ''}`;
    if (pushDelivery && !(notification.conversationId && viewedConversations.get(viewKey)?.size)) {
      // Not awaited: the person who caused the event must not wait for Expo to answer.
      Promise.resolve(notification).then(pushDelivery).catch(() => { /* push delivery is best effort */ });
    }
    return notification;
  }

  async function list(userId, options = {}) {
    const limit = Math.min(Math.max(Number(options.limit) || 30, 1), 100);
    const beforeId = options.before == null || options.before === '' ? null : Number(options.before);
    if (beforeId !== null && (!Number.isInteger(beforeId) || beforeId < 1)) throw new AppError(422, 'before must be a positive notification ID', 'INVALID_NOTIFICATION_CURSOR');
    const rows = await repository.listNotifications(userId, { limit, beforeId, type: options.type, unread: options.unread === true || options.unread === 'true' });
    const hasMore = rows.length > limit;
    return { notifications: rows.slice(0, limit).map(publicNotification), pagination: { limit, hasMore, nextBefore: hasMore ? Number(rows[limit].id) : null } };
  }
  async function unreadCount(userId) { return { count: await repository.unreadCount(userId) }; }
  async function markRead(userId, id) { if (!Number.isInteger(Number(id)) || Number(id) < 1) throw new AppError(422, 'notificationId must be positive', 'INVALID_NOTIFICATION_ID'); if (!(await repository.markRead(userId, Number(id)))) throw new AppError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND'); return { message: 'Notification marked as read' }; }
  async function markAllRead(userId) { return { message: 'Notifications marked as read', updated: await repository.markAllRead(userId) }; }
  async function updatePreferences(userId, input) { const fields = {}; ['taskAssignments', 'comments', 'joinRequests', 'taskStatusChanges', 'chatMessages'].forEach((key) => { if (input[key] !== undefined) { if (typeof input[key] !== 'boolean') throw new AppError(422, `${key} must be boolean`, 'INVALID_NOTIFICATION_PREFERENCE'); fields[key] = input[key]; } }); const result = await repository.updatePreferences(userId, fields); preferenceCache.delete(Number(userId)); return { preferences: await preferences(userId) || result }; }
  async function registerPushToken(userId, token, platform) { if (typeof token !== 'string' || !/^Expo(nent)?PushToken\[[^\]]+\]$/.test(token)) throw new AppError(422, 'A valid Expo push token is required', 'INVALID_PUSH_TOKEN'); await repository.registerPushToken({ userId, token, platform }); return { message: 'Push token registered' }; }
  async function unregisterPushToken(userId, token) { if (typeof token !== 'string' || !token) throw new AppError(422, 'Push token is required', 'INVALID_PUSH_TOKEN'); await repository.deactivatePushToken(userId, token); return { message: 'Push token deactivated' }; }
  function setRealtimeDelivery(fn) { realtimeDelivery = fn || (() => {}); }
  function setPushDelivery(fn) { pushDelivery = fn; }
  function setUserConversation(userId, conversationId, online, socketId) { const key = `${Number(userId)}:${Number(conversationId)}`; const set = viewedConversations.get(key) || new Set(); if (online) set.add(socketId); else set.delete(socketId); if (set.size) viewedConversations.set(key, set); else viewedConversations.delete(key); }
  return { createNotification, list, unreadCount, markRead, markAllRead, preferences, updatePreferences, registerPushToken, unregisterPushToken, setRealtimeDelivery, setPushDelivery, setUserConversation };
}

module.exports = { createNotificationService, publicNotification, TYPES };
