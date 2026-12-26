const { pool } = require('../config/db');

function createNotificationRepository(database = pool) {
  function methods(executor) {
    return {
      async findPreferences(userId) {
        const [rows] = await executor.execute('SELECT * FROM notification_preferences WHERE user_id = ?', [userId]);
        return rows[0] || null;
      },
      async createDefaultPreferences(userId) {
        await executor.execute('INSERT IGNORE INTO notification_preferences (user_id) VALUES (?)', [userId]);
        return this.findPreferences(userId);
      },
      async updatePreferences(userId, fields) {
        const columns = { taskAssignments: 'task_assignments', comments: 'comments', joinRequests: 'join_requests', taskStatusChanges: 'task_status_changes', chatMessages: 'chat_messages' };
        const assignments = []; const values = [];
        Object.entries(fields).forEach(([key, value]) => { if (columns[key] && typeof value === 'boolean') { assignments.push(`${columns[key]} = ?`); values.push(value); } });
        if (assignments.length) { values.push(userId); await executor.execute(`UPDATE notification_preferences SET ${assignments.join(', ')} WHERE user_id = ?`, values); }
        return this.findPreferences(userId);
      },
      async createNotification(input) {
        const [result] = await executor.execute(
          `INSERT IGNORE INTO notifications
             (recipient_user_id, notification_type, title, message, related_type, related_id, workspace_id, project_id, task_id, conversation_id, dedupe_key)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [input.recipientUserId, input.type, input.title, input.message, input.relatedType || null, input.relatedId || null, input.workspaceId || null, input.projectId || null, input.taskId || null, input.conversationId || null, input.dedupeKey]
        );
        if (!result.affectedRows) return null;
        const [rows] = await executor.execute('SELECT * FROM notifications WHERE id = ?', [result.insertId]);
        return rows[0] || null;
      },
      async listNotifications(userId, { limit, beforeId, type, unread }) {
        const conditions = ['recipient_user_id = ?']; const values = [userId];
        if (beforeId !== null) { conditions.push('id < ?'); values.push(beforeId); }
        if (type) { conditions.push('notification_type = ?'); values.push(type); }
        if (unread) conditions.push('read_at IS NULL');
        values.push(limit + 1);
        const [rows] = await executor.execute(`SELECT * FROM notifications WHERE ${conditions.join(' AND ')} ORDER BY id DESC LIMIT ?`, values);
        return rows;
      },
      async unreadCount(userId) {
        const [rows] = await executor.execute('SELECT COUNT(*) AS count FROM notifications WHERE recipient_user_id = ? AND read_at IS NULL', [userId]);
        return Number(rows[0].count);
      },
      async markRead(userId, notificationId) {
        const [result] = await executor.execute('UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP) WHERE id = ? AND recipient_user_id = ?', [notificationId, userId]);
        return result.affectedRows;
      },
      async markAllRead(userId) {
        const [result] = await executor.execute('UPDATE notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP) WHERE recipient_user_id = ? AND read_at IS NULL', [userId]);
        return result.affectedRows;
      },
      async registerPushToken({ userId, token, platform }) {
        await executor.execute(
          `INSERT INTO notification_push_tokens (user_id, token, platform, is_active, last_seen_at)
           VALUES (?, ?, ?, TRUE, CURRENT_TIMESTAMP)
           ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), platform = VALUES(platform), is_active = TRUE, last_seen_at = CURRENT_TIMESTAMP`,
          [userId, token, platform || null]
        );
      },
      // With unseenForSeconds, a registration made more recently than that stays active.
      async deactivatePushToken(userId, token, unseenForSeconds = null) {
        const isOlder = unseenForSeconds === null ? '' : ' AND last_seen_at <= CURRENT_TIMESTAMP - INTERVAL ? SECOND';
        await executor.execute(`UPDATE notification_push_tokens SET is_active = FALSE WHERE user_id = ? AND token = ?${isOlder}`, [userId, token, ...(unseenForSeconds === null ? [] : [unseenForSeconds])]);
      },
      async listActivePushTokens(userId) {
        const [rows] = await executor.execute('SELECT token FROM notification_push_tokens WHERE user_id = ? AND is_active = TRUE', [userId]);
        return rows.map((row) => row.token);
      }
    };
  }
  return { ...methods(database), async transaction(work) { const connection = await database.getConnection(); try { await connection.beginTransaction(); const result = await work(methods(connection)); await connection.commit(); return result; } catch (error) { await connection.rollback(); throw error; } finally { connection.release(); } } };
}

module.exports = { createNotificationRepository };
