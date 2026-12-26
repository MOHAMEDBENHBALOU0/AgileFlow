const { pool } = require('../config/db');

function createChatRepository(database = pool) {
  function methods(executor) {
    return {
      async findMembership(workspaceId, userId) {
        const [rows] = await executor.execute(
          'SELECT workspace_id, user_id, role FROM workspace_members WHERE workspace_id = ? AND user_id = ?',
          [workspaceId, userId]
        );
        return rows[0] || null;
      },

      async findGroupConversation(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, conversation_type, created_at, updated_at
           FROM chat_conversations WHERE workspace_id = ? AND conversation_type = 'group'`,
          [workspaceId]
        );
        return rows[0] || null;
      },

      async findPrivateConversation(workspaceId, userOneId, userTwoId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, conversation_type, created_at, updated_at,
             participant_one_id, participant_two_id
           FROM chat_conversations
           WHERE workspace_id = ? AND conversation_type = 'private'
             AND participant_one_id = ? AND participant_two_id = ?`,
          [workspaceId, userOneId, userTwoId]
        );
        return rows[0] || null;
      },

      async createConversation({ workspaceId, type, groupWorkspaceId = null, participantOneId = null, participantTwoId = null }) {
        const [result] = await executor.execute(
          `INSERT INTO chat_conversations
             (workspace_id, conversation_type, group_workspace_id, participant_one_id, participant_two_id)
           VALUES (?, ?, ?, ?, ?)`,
          [workspaceId, type, groupWorkspaceId, participantOneId, participantTwoId]
        );
        return result.insertId;
      },

      async addParticipant(conversationId, userId) {
        await executor.execute(
          'INSERT INTO chat_conversation_participants (conversation_id, user_id) VALUES (?, ?)',
          [conversationId, userId]
        );
      },

      async findConversation(conversationId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, conversation_type, created_at, updated_at,
             participant_one_id, participant_two_id
           FROM chat_conversations WHERE id = ? AND workspace_id = ?`,
          [conversationId, workspaceId]
        );
        return rows[0] || null;
      },

      async canAccessConversation(conversationId, workspaceId, userId) {
        const [rows] = await executor.execute(
          `SELECT c.id
           FROM chat_conversations c
           WHERE c.id = ? AND c.workspace_id = ?
             AND ((c.conversation_type = 'group' AND EXISTS (
               SELECT 1 FROM workspace_members wm WHERE wm.workspace_id = c.workspace_id AND wm.user_id = ?
             )) OR (c.conversation_type = 'private' AND EXISTS (
               SELECT 1 FROM chat_conversation_participants cp
               WHERE cp.conversation_id = c.id AND cp.user_id = ?
             )))`,
          [conversationId, workspaceId, userId, userId]
        );
        return Boolean(rows[0]);
      },

      async listConversations(workspaceId, userId) {
        const [rows] = await executor.execute(
          `SELECT c.id, c.workspace_id, c.conversation_type, c.created_at, c.updated_at,
             c.participant_one_id, c.participant_two_id,
             (SELECT m.content FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message,
             (SELECT m.created_at FROM chat_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_at
           FROM chat_conversations c
           WHERE c.workspace_id = ? AND (
             c.conversation_type = 'group' OR EXISTS (
               SELECT 1 FROM chat_conversation_participants cp
               WHERE cp.conversation_id = c.id AND cp.user_id = ?
             )
           )
           ORDER BY COALESCE(last_message_at, c.updated_at) DESC, c.id DESC`,
          [workspaceId, userId]
        );
        return rows;
      },

      async listParticipants(conversationId) {
        const [rows] = await executor.execute(
          `SELECT cp.user_id, u.full_name, u.email, u.avatar_url
           FROM chat_conversation_participants cp JOIN users u ON u.id = cp.user_id
           WHERE cp.conversation_id = ? ORDER BY cp.user_id`,
          [conversationId]
        );
        return rows;
      },

      async listConversationRecipientIds(conversationId, workspaceId, senderId) {
        const [rows] = await executor.execute(
          `SELECT DISTINCT user_id FROM (
             SELECT wm.user_id FROM chat_conversations c JOIN workspace_members wm ON wm.workspace_id = c.workspace_id
             WHERE c.id = ? AND c.workspace_id = ? AND c.conversation_type = 'group'
             UNION ALL
             SELECT cp.user_id FROM chat_conversation_participants cp
             JOIN chat_conversations c ON c.id = cp.conversation_id
             JOIN workspace_members wm ON wm.workspace_id = c.workspace_id AND wm.user_id = cp.user_id
             WHERE cp.conversation_id = ?
           ) recipients WHERE user_id <> ?`,
          [conversationId, workspaceId, conversationId, senderId]
        );
        return rows.map((row) => Number(row.user_id));
      },

      async createMessage({ conversationId, senderId, content }) {
        const [result] = await executor.execute(
          'INSERT INTO chat_messages (conversation_id, sender_id, content) VALUES (?, ?, ?)',
          [conversationId, senderId, content]
        );
        return result.insertId;
      },

      async findMessage(messageId, conversationId) {
        const [rows] = await executor.execute(
          `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at,
             u.full_name AS sender_name, u.email AS sender_email, u.avatar_url AS sender_avatar_url
           FROM chat_messages m JOIN users u ON u.id = m.sender_id
           WHERE m.id = ? AND m.conversation_id = ?`,
          [messageId, conversationId]
        );
        return rows[0] || null;
      },

      async listMessages(conversationId, limit, beforeId = null) {
        const params = [conversationId];
        let cursor = '';
        if (beforeId !== null) { cursor = 'AND m.id < ?'; params.push(beforeId); }
        params.push(limit + 1);
        const [rows] = await executor.execute(
          `SELECT m.id, m.conversation_id, m.sender_id, m.content, m.created_at,
             u.full_name AS sender_name, u.email AS sender_email, u.avatar_url AS sender_avatar_url
           FROM chat_messages m JOIN users u ON u.id = m.sender_id
           WHERE m.conversation_id = ? ${cursor}
           ORDER BY m.id DESC LIMIT ?`,
          params
        );
        return rows;
      }
    };
  }

  return {
    ...methods(database),
    async transaction(work) {
      const connection = await database.getConnection();
      try {
        await connection.beginTransaction();
        const result = await work(methods(connection));
        await connection.commit();
        return result;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
  };
}

module.exports = { createChatRepository };
