const { pool } = require('../config/db');
const { fileReferenceMethods } = require('./fileReferences');

function createWorkspaceRepository(database = pool) {
  function methods(executor) {
    return {
      ...fileReferenceMethods(executor),
      async findMembership(workspaceId, userId) {
        const [rows] = await executor.execute(
          'SELECT workspace_id, user_id, role, joined_at FROM workspace_members WHERE workspace_id = ? AND user_id = ?',
          [workspaceId, userId]
        );
        return rows[0] || null;
      },

      async lockUser(userId) {
        const [rows] = await executor.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
        return rows[0] || null;
      },

      async lockWorkspace(workspaceId) {
        const [rows] = await executor.execute('SELECT id FROM workspaces WHERE id = ? FOR UPDATE', [workspaceId]);
        return rows[0] || null;
      },

      async countUserMemberships(userId) {
        const [rows] = await executor.execute('SELECT COUNT(*) AS membership_count FROM workspace_members WHERE user_id = ?', [userId]);
        return Number(rows[0].membership_count);
      },

      async createWorkspace({ name, description, imageUrl, createdBy }) {
        const [result] = await executor.execute(
          'INSERT INTO workspaces (name, description, image_url, created_by) VALUES (?, ?, ?, ?)',
          [name, description || null, imageUrl || null, createdBy]
        );
        return result.insertId;
      },

      async addMember({ workspaceId, userId, role, invitedBy = null }) {
        await executor.execute(
          'INSERT INTO workspace_members (workspace_id, user_id, role, invited_by) VALUES (?, ?, ?, ?)',
          [workspaceId, userId, role, invitedBy]
        );
      },

      async listUserWorkspaces(userId) {
        const [rows] = await executor.execute(
          `SELECT w.id, w.name, w.description, w.image_url, w.created_by, w.created_at, w.updated_at,
             wm.role, COUNT(all_members.user_id) AS member_count
           FROM workspaces w
           JOIN workspace_members wm ON wm.workspace_id = w.id AND wm.user_id = ?
           LEFT JOIN workspace_members all_members ON all_members.workspace_id = w.id
           GROUP BY w.id, wm.role
           ORDER BY w.updated_at DESC, w.id DESC`,
          [userId]
        );
        return rows;
      },

      async getWorkspace(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT w.id, w.name, w.description, w.image_url, w.created_by, w.created_at, w.updated_at,
             COUNT(wm.user_id) AS member_count
           FROM workspaces w
           LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
           WHERE w.id = ?
           GROUP BY w.id`,
          [workspaceId]
        );
        return rows[0] || null;
      },

      async updateWorkspace({ workspaceId, name, imageUrl }) {
        const updates = [];
        const values = [];
        if (name !== undefined) { updates.push('name = ?'); values.push(name); }
        if (imageUrl !== undefined) { updates.push('image_url = ?'); values.push(imageUrl); }
        if (updates.length > 0) {
          values.push(workspaceId);
          await executor.execute(`UPDATE workspaces SET ${updates.join(', ')} WHERE id = ?`, values);
        }
      },

      async listMembers(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT u.id, u.full_name, u.email, u.avatar_url, wm.role, wm.joined_at
           FROM workspace_members wm JOIN users u ON u.id = wm.user_id
           WHERE wm.workspace_id = ? ORDER BY FIELD(wm.role, 'Owner', 'Admin', 'Member'), u.full_name`,
          [workspaceId]
        );
        return rows;
      },

      async updateMemberRole({ workspaceId, userId, role }) {
        const [result] = await executor.execute(
          'UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ?',
          [role, workspaceId, userId]
        );
        return result.affectedRows;
      },

      async removeMember({ workspaceId, userId }) {
        const [result] = await executor.execute(
          'DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?',
          [workspaceId, userId]
        );
        return result.affectedRows;
      },

      // Everything a workspace owns outside the database, plus who must be told it is gone.
      async listWorkspaceAssets(workspaceId) {
        const [images] = await executor.execute(
          `SELECT image_url FROM workspaces WHERE id = ? AND image_url IS NOT NULL
           UNION SELECT image_url FROM projects WHERE workspace_id = ? AND image_url IS NOT NULL`,
          [workspaceId, workspaceId]
        );
        const [attachments] = await executor.execute(
          `SELECT a.storage_key FROM attachments a
           JOIN tasks t ON t.id = a.task_id JOIN projects p ON p.id = t.project_id
           WHERE p.workspace_id = ? AND a.storage_key IS NOT NULL`,
          [workspaceId]
        );
        const [members] = await executor.execute('SELECT user_id FROM workspace_members WHERE workspace_id = ?', [workspaceId]);
        return {
          imageUrls: images.map((row) => row.image_url),
          storageKeys: attachments.map((row) => row.storage_key),
          memberIds: members.map((row) => Number(row.user_id))
        };
      },

      // Members, codes, requests, projects, tasks, comments, attachments, sprints,
      // chat and notifications are removed by their ON DELETE CASCADE foreign keys.
      async deleteWorkspace(workspaceId) {
        const [result] = await executor.execute('DELETE FROM workspaces WHERE id = ?', [workspaceId]);
        return result.affectedRows;
      },

      async createJoinCode({ workspaceId, codeHash, createdBy, expiresAt, maxUses }) {
        const [result] = await executor.execute(
          `INSERT INTO join_codes
             (workspace_id, code_hash, created_by, expires_at, max_uses, usage_count, is_active)
           VALUES (?, ?, ?, ?, ?, 0, TRUE)`,
          [workspaceId, codeHash, createdBy, expiresAt || null, maxUses]
        );
        return result.insertId;
      },

      async listJoinCodes(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, created_by, expires_at, revoked_at, max_uses,
             usage_count, is_active, created_at
           FROM join_codes WHERE workspace_id = ? ORDER BY created_at DESC`,
          [workspaceId]
        );
        return rows;
      },

      async findJoinCodeByIdForUpdate(joinCodeId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, created_by, expires_at, revoked_at, max_uses,
             usage_count, is_active FROM join_codes WHERE id = ? FOR UPDATE`,
          [joinCodeId]
        );
        return rows[0] || null;
      },

      async findJoinCodeByHashForUpdate(codeHash) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, created_by, expires_at, revoked_at, max_uses,
             usage_count, is_active FROM join_codes WHERE code_hash = ? FOR UPDATE`,
          [codeHash]
        );
        return rows[0] || null;
      },

      async updateJoinCode({ joinCodeId, codeHash, expiresAt, maxUses, isActive, usageCount }) {
        await executor.execute(
          `UPDATE join_codes SET code_hash = COALESCE(?, code_hash), expires_at = ?,
             max_uses = ?, is_active = ?, revoked_at = ?${usageCount === undefined ? '' : ', usage_count = ?'}
           WHERE id = ?`,
          usageCount === undefined
            ? [codeHash || null, expiresAt || null, maxUses, isActive, isActive ? null : new Date(), joinCodeId]
            : [codeHash || null, expiresAt || null, maxUses, isActive, isActive ? null : new Date(), usageCount, joinCodeId]
        );
      },

      async findPendingJoinRequest(workspaceId, userId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, user_id, join_code_id, status, reviewed_by, reviewed_at, created_at
           FROM join_requests WHERE workspace_id = ? AND user_id = ? AND status = 'Pending'`,
          [workspaceId, userId]
        );
        return rows[0] || null;
      },

      async createJoinRequest({ workspaceId, userId, joinCodeId }) {
        const [result] = await executor.execute(
          `INSERT INTO join_requests (workspace_id, user_id, join_code_id, status)
           VALUES (?, ?, ?, 'Pending')`,
          [workspaceId, userId, joinCodeId]
        );
        return result.insertId;
      },

      async incrementJoinCodeUsage(joinCodeId) {
        await executor.execute('UPDATE join_codes SET usage_count = usage_count + 1 WHERE id = ?', [joinCodeId]);
      },

      async listPendingJoinRequests(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT jr.id, jr.workspace_id, jr.user_id, jr.join_code_id, jr.status,
             jr.created_at, u.full_name, u.email, u.avatar_url
           FROM join_requests jr JOIN users u ON u.id = jr.user_id
           WHERE jr.workspace_id = ? AND jr.status = 'Pending' ORDER BY jr.created_at ASC`,
          [workspaceId]
        );
        return rows;
      },

      async findJoinRequestForUpdate(requestId) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id, user_id, join_code_id, status, reviewed_by, reviewed_at
           FROM join_requests WHERE id = ? FOR UPDATE`,
          [requestId]
        );
        return rows[0] || null;
      },

      // A person has at most one request per status in a workspace (uq_join_requests_state),
      // so an earlier decision makes room for the same decision on a new request.
      async removeEarlierDecision({ workspaceId, userId, status, requestId }) {
        const [rows] = await executor.execute(
          'SELECT id FROM join_requests WHERE workspace_id = ? AND user_id = ? AND status = ? AND id <> ?',
          [workspaceId, userId, status, requestId]
        );
        for (const row of rows) await executor.execute('DELETE FROM join_requests WHERE id = ?', [row.id]);
      },

      async updateJoinRequest({ requestId, status, reviewedBy, reviewedAt }) {
        await executor.execute(
          `UPDATE join_requests SET status = ?, reviewed_by = ?, reviewed_at = ?
           WHERE id = ? AND status = 'Pending'`,
          [status, reviewedBy, reviewedAt, requestId]
        );
      },

      async transferOwnership({ workspaceId, currentOwnerId, newOwnerId }) {
        await executor.execute(
          `UPDATE workspace_members SET role = 'Admin'
           WHERE workspace_id = ? AND user_id = ? AND role = 'Owner'`,
          [workspaceId, currentOwnerId]
        );
        await executor.execute(
          `UPDATE workspace_members SET role = 'Owner'
           WHERE workspace_id = ? AND user_id = ?`,
          [workspaceId, newOwnerId]
        );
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

module.exports = { createWorkspaceRepository };
