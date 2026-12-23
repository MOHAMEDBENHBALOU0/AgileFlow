const { pool } = require('../config/db');
const { fileReferenceMethods } = require('./fileReferences');

function createTaskRepository(database = pool) {
  function methods(executor) {
    const taskSelect = `
      SELECT t.id, t.project_id, t.title, t.description, t.priority, t.status,
        t.assignee_id, t.start_date, t.deadline, t.created_at, t.updated_at,
        u.full_name AS assignee_name, u.email AS assignee_email, u.avatar_url AS assignee_avatar_url
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN users u ON u.id = t.assignee_id
      WHERE t.id = ? AND t.project_id = ? AND p.workspace_id = ?`;

    return {
      ...fileReferenceMethods(executor),
      async findProject(projectId, workspaceId, forUpdate = false) {
        const [rows] = await executor.execute(
          `SELECT id, workspace_id FROM projects WHERE id = ? AND workspace_id = ?${forUpdate ? ' FOR UPDATE' : ''}`,
          [projectId, workspaceId]
        );
        return rows[0] || null;
      },

      async findMembership(workspaceId, userId) {
        const [rows] = await executor.execute(
          'SELECT workspace_id, user_id, role FROM workspace_members WHERE workspace_id = ? AND user_id = ?',
          [workspaceId, userId]
        );
        return rows[0] || null;
      },

      async listTasks(projectId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT t.id, t.project_id, t.title, t.description, t.priority, t.status,
             t.assignee_id, t.start_date, t.deadline, t.created_at, t.updated_at,
             u.full_name AS assignee_name, u.email AS assignee_email, u.avatar_url AS assignee_avatar_url
           FROM tasks t JOIN projects p ON p.id = t.project_id
           JOIN users u ON u.id = t.assignee_id
           WHERE t.project_id = ? AND p.workspace_id = ?
           ORDER BY t.created_at DESC, t.id DESC`,
          [projectId, workspaceId]
        );
        return rows;
      },

      async findTask(taskId, projectId, workspaceId, forUpdate = false) {
        const [rows] = await executor.execute(`${taskSelect}${forUpdate ? ' FOR UPDATE' : ''}`, [taskId, projectId, workspaceId]);
        return rows[0] || null;
      },

      async createTask({ projectId, title, description, priority, status, assigneeId, startDate, deadline }) {
        const [result] = await executor.execute(
          `INSERT INTO tasks (project_id, title, description, priority, status, assignee_id, start_date, deadline, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, IF(? = 'Done', CURRENT_TIMESTAMP, NULL))`,
          [projectId, title, description, priority, status, assigneeId, startDate, deadline, status]
        );
        return result.insertId;
      },

      async updateTask({ taskId, projectId, fields }) {
        const columnMap = { title: 'title', description: 'description', priority: 'priority', status: 'status', assigneeId: 'assignee_id', startDate: 'start_date', deadline: 'deadline' };
        const assignments = [];
        const values = [];
        Object.entries(fields).forEach(([key, value]) => {
          if (value !== undefined && columnMap[key]) {
            assignments.push(`${columnMap[key]} = ?`);
            values.push(value);
          }
        });
        if (!assignments.length) return 0;
        if (fields.status !== undefined) {
          assignments.push("completed_at = IF(? = 'Done', COALESCE(completed_at, CURRENT_TIMESTAMP), NULL)");
          values.push(fields.status);
        }
        values.push(taskId, projectId);
        const [result] = await executor.execute(`UPDATE tasks SET ${assignments.join(', ')} WHERE id = ? AND project_id = ?`, values);
        return result.affectedRows;
      },

      async deleteTask(taskId, projectId) {
        const [result] = await executor.execute('DELETE FROM tasks WHERE id = ? AND project_id = ?', [taskId, projectId]);
        return result.affectedRows;
      },

      async listComments(taskId) {
        const [rows] = await executor.execute(
          `SELECT c.id, c.task_id, c.author_id, c.body, c.created_at, c.updated_at,
             u.full_name AS author_name, u.avatar_url AS author_avatar_url
           FROM comments c JOIN users u ON u.id = c.author_id
           WHERE c.task_id = ? ORDER BY c.created_at ASC, c.id ASC`,
          [taskId]
        );
        return rows;
      },

      async createComment({ taskId, authorId, body }) {
        const [result] = await executor.execute('INSERT INTO comments (task_id, author_id, body) VALUES (?, ?, ?)', [taskId, authorId, body]);
        return result.insertId;
      },

      async listAttachments(taskId) {
        const [rows] = await executor.execute(
          `SELECT a.id, a.task_id, a.uploaded_by, a.file_name, a.mime_type,
             a.storage_key, a.file_size, a.created_at, u.full_name AS uploader_name
           FROM attachments a JOIN users u ON u.id = a.uploaded_by
           WHERE a.task_id = ? ORDER BY a.created_at ASC, a.id ASC`,
          [taskId]
        );
        return rows;
      },

      async createAttachment({ taskId, uploadedBy, fileName, mimeType, storageKey, fileSize }) {
        const [result] = await executor.execute(
          `INSERT INTO attachments (task_id, uploaded_by, file_name, mime_type, storage_key, file_size)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [taskId, uploadedBy, fileName, mimeType, storageKey, fileSize]
        );
        return result.insertId;
      },

      async deleteAttachment(attachmentId, taskId) {
        const [result] = await executor.execute('DELETE FROM attachments WHERE id = ? AND task_id = ?', [attachmentId, taskId]);
        return result.affectedRows;
      },

      async findAttachment(attachmentId, taskId) {
        const [rows] = await executor.execute(
          `SELECT a.id, a.task_id, a.uploaded_by, a.file_name, a.mime_type,
             a.storage_key, a.file_size, a.created_at
           FROM attachments a WHERE a.id = ? AND a.task_id = ?`,
          [attachmentId, taskId]
        );
        return rows[0] || null;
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

module.exports = { createTaskRepository };
