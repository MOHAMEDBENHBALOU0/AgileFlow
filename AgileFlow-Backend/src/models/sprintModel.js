const { pool } = require('../config/db');

function createSprintRepository(database = pool) {
  function methods(executor) {
    const sprintColumns = `s.id, s.project_id, s.name, s.goal, s.start_date, s.end_date,
      s.duration_weeks, s.status, s.retrospective_note, s.created_by, s.created_at, s.updated_at,
      s.completed_at, DATE_FORMAT(s.completed_at, '%Y-%m-%d') AS completed_on`;
    // Unfinished tasks leave a sprint when it is completed, so its result is stored with it.
    const taskCounts = `COALESCE(s.final_task_count, COUNT(st.task_id)) AS task_count,
      COALESCE(s.final_done_count, SUM(CASE WHEN t.status = 'Done' THEN 1 ELSE 0 END), 0) AS completed_task_count`;
    const taskColumns = `t.id, t.project_id, t.title, t.description, t.priority, t.status,
      t.assignee_id, t.start_date, t.deadline, t.created_at, t.updated_at,
      u.full_name AS assignee_name, u.email AS assignee_email, u.avatar_url AS assignee_avatar_url`;
    return {
      async findProject(projectId, workspaceId, forUpdate = false) {
        const [rows] = await executor.execute(`SELECT id, workspace_id FROM projects WHERE id = ? AND workspace_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [projectId, workspaceId]);
        return rows[0] || null;
      },
      async findSprint(sprintId, projectId, workspaceId, forUpdate = false) {
        const [rows] = await executor.execute(
          `SELECT ${sprintColumns}, ${taskCounts}
           FROM sprints s JOIN projects p ON p.id = s.project_id
           LEFT JOIN sprint_tasks st ON st.sprint_id = s.id
           LEFT JOIN tasks t ON t.id = st.task_id
           WHERE s.id = ? AND s.project_id = ? AND p.workspace_id = ?
           GROUP BY s.id${forUpdate ? ' FOR UPDATE' : ''}`,
          [sprintId, projectId, workspaceId]
        );
        return rows[0] || null;
      },
      async listSprints(projectId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT ${sprintColumns}, ${taskCounts}
           FROM sprints s JOIN projects p ON p.id = s.project_id
           LEFT JOIN sprint_tasks st ON st.sprint_id = s.id
           LEFT JOIN tasks t ON t.id = st.task_id
           WHERE s.project_id = ? AND p.workspace_id = ?
           GROUP BY s.id ORDER BY s.created_at DESC, s.id DESC`,
          [projectId, workspaceId]
        );
        return rows;
      },
      async findActiveSprintForUpdate(projectId) {
        const [rows] = await executor.execute('SELECT id FROM sprints WHERE project_id = ? AND status = \'Active\' FOR UPDATE', [projectId]);
        return rows[0] || null;
      },
      async createSprint({ projectId, name, goal, startDate, endDate, durationWeeks, status, createdBy, retrospectiveNote = null }) {
        const [result] = await executor.execute(
          `INSERT INTO sprints (project_id, name, goal, start_date, end_date, duration_weeks, status, retrospective_note, created_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [projectId, name, goal, startDate, endDate, durationWeeks, status, retrospectiveNote, createdBy]
        );
        return result.insertId;
      },
      async updateSprint({ sprintId, projectId, fields }) {
        const columnMap = { name: 'name', goal: 'goal', startDate: 'start_date', endDate: 'end_date', durationWeeks: 'duration_weeks', status: 'status', retrospectiveNote: 'retrospective_note' };
        const assignments = [];
        const values = [];
        Object.entries(fields).forEach(([key, value]) => {
          if (value !== undefined && columnMap[key]) { assignments.push(`${columnMap[key]} = ?`); values.push(value); }
        });
        if (!assignments.length) return 0;
        values.push(sprintId, projectId);
        const [result] = await executor.execute(`UPDATE sprints SET ${assignments.join(', ')} WHERE id = ? AND project_id = ?`, values);
        return result.affectedRows;
      },
      async deleteSprint(sprintId, projectId) {
        const [result] = await executor.execute('DELETE FROM sprints WHERE id = ? AND project_id = ?', [sprintId, projectId]);
        return result.affectedRows;
      },
      async listSprintTasks(sprintId, projectId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT ${taskColumns}, st.added_by, st.created_at AS added_at
           FROM sprint_tasks st JOIN tasks t ON t.id = st.task_id
           JOIN projects p ON p.id = t.project_id JOIN users u ON u.id = t.assignee_id
           WHERE st.sprint_id = ? AND t.project_id = ? AND p.workspace_id = ?
           ORDER BY st.created_at ASC, t.id ASC`,
          [sprintId, projectId, workspaceId]
        );
        return rows;
      },
      async findTask(taskId, projectId, forUpdate = false) {
        const [rows] = await executor.execute(`SELECT id, project_id, status FROM tasks WHERE id = ? AND project_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [taskId, projectId]);
        return rows[0] || null;
      },
      async findSprintTask(taskId, forUpdate = false) {
        const [rows] = await executor.execute(`SELECT st.sprint_id, st.task_id, s.status AS sprint_status FROM sprint_tasks st JOIN sprints s ON s.id = st.sprint_id WHERE st.task_id = ?${forUpdate ? ' FOR UPDATE' : ''}`, [taskId]);
        return rows[0] || null;
      },
      async addSprintTask({ sprintId, taskId, addedBy }) {
        await executor.execute('INSERT INTO sprint_tasks (sprint_id, task_id, added_by) VALUES (?, ?, ?)', [sprintId, taskId, addedBy]);
      },
      async removeSprintTask(sprintId, taskId) {
        const [result] = await executor.execute('DELETE FROM sprint_tasks WHERE sprint_id = ? AND task_id = ?', [sprintId, taskId]);
        return result.affectedRows;
      },
      async completeSprint({ sprintId, projectId, taskCount, doneCount }) {
        await executor.execute(
          `UPDATE sprints SET status = 'Completed', completed_at = CURRENT_TIMESTAMP, final_task_count = ?, final_done_count = ?
           WHERE id = ? AND project_id = ?`,
          [taskCount, doneCount, sprintId, projectId]
        );
        await executor.execute(
          "DELETE st FROM sprint_tasks st JOIN tasks t ON t.id = st.task_id WHERE st.sprint_id = ? AND t.status <> 'Done'",
          [sprintId]
        );
      },
      // Days come from the database, so they share one time zone with completed_at.
      async currentDate() {
        const [rows] = await executor.execute("SELECT DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today");
        return rows[0].today;
      },
      async listCompletionDays(sprintId) {
        const [rows] = await executor.execute(
          `SELECT DATE_FORMAT(t.completed_at, '%Y-%m-%d') AS completed_on
           FROM sprint_tasks st JOIN tasks t ON t.id = st.task_id
           WHERE st.sprint_id = ? AND t.status = 'Done'`,
          [sprintId]
        );
        return rows.map((row) => row.completed_on);
      },
      async listMemberProgress(projectId, workspaceId) {
        const [rows] = await executor.execute(
          `SELECT u.id, u.full_name, u.avatar_url, COUNT(t.id) AS task_count,
             COALESCE(SUM(t.status = 'Done'), 0) AS completed_task_count,
             COALESCE(SUM(t.status IN ('In Progress', 'In Review')), 0) AS active_task_count
           FROM workspace_members wm JOIN users u ON u.id = wm.user_id
           LEFT JOIN tasks t ON t.assignee_id = u.id AND t.project_id = ?
           WHERE wm.workspace_id = ?
           GROUP BY u.id, u.full_name, u.avatar_url ORDER BY u.full_name, u.id`,
          [projectId, workspaceId]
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

module.exports = { createSprintRepository };
