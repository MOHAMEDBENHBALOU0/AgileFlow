
const { pool } = require('../config/db');
const { fileReferenceMethods } = require('./fileReferences');

function createProjectRepository(database = pool) {
  function methods(executor) {
    return {
      ...fileReferenceMethods(executor),
      async lockWorkspace(workspaceId) {
        const [rows] = await executor.execute(
          'SELECT id FROM workspaces WHERE id = ? FOR UPDATE',
          [workspaceId]
        );

        return rows[0] || null;
      },

      async findProjectByWorkspace(workspaceId) {
        const [rows] = await executor.execute(
          `SELECT
             p.id,
             p.workspace_id,
             p.name,
             p.description,
             p.image_url,
             p.start_date,
             p.deadline,
             p.status,
             p.priority,
             p.created_by,
             p.created_at,
             p.updated_at,
             COUNT(t.id) AS task_count,
             COALESCE(
               SUM(CASE WHEN t.status = 'Done' THEN 1 ELSE 0 END),
               0
             ) AS completed_task_count
           FROM projects p
           LEFT JOIN tasks t ON t.project_id = p.id
           WHERE p.workspace_id = ?
           GROUP BY p.id`,
          [workspaceId]
        );

        return rows[0] || null;
      },

      async findProjectById(projectId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT
             p.id,
             p.workspace_id,
             p.name,
             p.description,
             p.image_url,
             p.start_date,
             p.deadline,
             p.status,
             p.priority,
             p.created_by,
             p.created_at,
             p.updated_at,
             COUNT(t.id) AS task_count,
             COALESCE(
               SUM(CASE WHEN t.status = 'Done' THEN 1 ELSE 0 END),
               0
             ) AS completed_task_count
           FROM projects p
           LEFT JOIN tasks t ON t.project_id = p.id
           WHERE p.id = ? AND p.workspace_id = ?
           GROUP BY p.id`,
          [projectId, workspaceId]
        );

        return rows[0] || null;
      },

      async createProject({
        workspaceId,
        name,
        description,
        image,
        startDate,
        deadline,
        status,
        priority,
        createdBy
      }) {
        const [result] = await executor.execute(
          `INSERT INTO projects (
             workspace_id,
             name,
             description,
             image_url,
             start_date,
             deadline,
             status,
             priority,
             created_by
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            workspaceId,
            name,
            description ?? null,
            image ?? null,
            startDate,
            deadline ?? null,
            status ?? 'Active',
            priority ?? 'Medium',
            createdBy
          ]
        );

        return result.insertId;
      },

      async updateProject({ projectId, workspaceId, fields }) {
        const assignments = [];
        const values = [];

        const columnMap = {
          name: 'name',
          description: 'description',
          image: 'image_url',
          startDate: 'start_date',
          deadline: 'deadline',
          status: 'status',
          priority: 'priority'
        };

        Object.entries(fields).forEach(([key, value]) => {
          if (value !== undefined && columnMap[key]) {
            assignments.push(`${columnMap[key]} = ?`);
            values.push(value);
          }
        });

        if (!assignments.length) return;

        values.push(projectId, workspaceId);

        await executor.execute(
          `UPDATE projects
           SET ${assignments.join(', ')}
           WHERE id = ? AND workspace_id = ?`,
          values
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

module.exports = { createProjectRepository };
