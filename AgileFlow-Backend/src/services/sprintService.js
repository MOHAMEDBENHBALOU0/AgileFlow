const { createSprintRepository } = require('../models/sprintModel');
const { AppError } = require('../utils/appError');

const STATUSES = new Set(['Planned', 'Active', 'Completed']);

function isDuplicate(error) { return error && error.code === 'ER_DUP_ENTRY'; }
function assertManager(role) { if (!['Owner', 'Admin'].includes(role)) throw new AppError(403, 'Insufficient workspace permissions', 'INSUFFICIENT_ROLE'); }
function validateDate(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError(422, `${field} must use YYYY-MM-DD format`, `INVALID_${field.toUpperCase()}`);
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new AppError(422, `${field} must be a valid date`, `INVALID_${field.toUpperCase()}`);
  return value;
}
function validateSprintInput(input, existing = {}, create = false) {
  const fields = {};
  if (input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length < 1 || input.name.trim().length > 180) throw new AppError(422, 'name must be 1 to 180 characters', 'INVALID_NAME');
    fields.name = input.name.trim();
  } else if (create) throw new AppError(422, 'name is required', 'INVALID_NAME');
  if (input.goal !== undefined) {
    if (input.goal !== null && (typeof input.goal !== 'string' || input.goal.length > 5000)) throw new AppError(422, 'goal must be at most 5000 characters', 'INVALID_GOAL');
    fields.goal = input.goal;
  }
  if (input.start_date !== undefined || create) fields.startDate = validateDate(input.start_date, 'start_date');
  if (input.end_date !== undefined || create) fields.endDate = validateDate(input.end_date, 'end_date');
  if (input.duration_weeks !== undefined || create) {
    const value = Number(input.duration_weeks);
    if (!Number.isInteger(value) || value < 1 || value > 4) throw new AppError(422, 'duration_weeks must be an integer from 1 to 4', 'INVALID_DURATION');
    fields.durationWeeks = value;
  }
  if (input.status !== undefined) {
    if (!STATUSES.has(input.status)) throw new AppError(422, 'status must be Planned, Active, or Completed', 'INVALID_STATUS');
    fields.status = input.status;
  } else if (create) fields.status = 'Planned';
  if (input.retrospective_note !== undefined) {
    if (input.retrospective_note !== null && (typeof input.retrospective_note !== 'string' || input.retrospective_note.length > 10000)) throw new AppError(422, 'retrospective_note must be at most 10000 characters', 'INVALID_RETROSPECTIVE');
    fields.retrospectiveNote = input.retrospective_note;
  }
  const start = fields.startDate || existing.start_date;
  const end = fields.endDate || existing.end_date;
  if (start && end && end < start) throw new AppError(422, 'end_date must be on or after start_date', 'INVALID_DATE_RANGE');
  return fields;
}
function publicSprint(row) {
  const total = Number(row.task_count || 0);
  const completed = Number(row.completed_task_count || 0);
  return {
    id: Number(row.id), projectId: Number(row.project_id), name: row.name, goal: row.goal,
    start_date: row.start_date, end_date: row.end_date, duration_weeks: Number(row.duration_weeks),
    status: row.status, retrospective_note: row.retrospective_note, createdBy: Number(row.created_by),
    createdAt: row.created_at, updatedAt: row.updated_at, taskCount: total, completedTaskCount: completed,
    progressPercentage: total === 0 ? 0 : Math.round((completed / total) * 100)
  };
}
function publicTask(row) {
  return { id: Number(row.id), projectId: Number(row.project_id), title: row.title, description: row.description, priority: row.priority, status: row.status, assigneeId: Number(row.assignee_id), assigneeName: row.assignee_name, assigneeEmail: row.assignee_email, assigneeAvatarUrl: row.assignee_avatar_url || null, start_date: row.start_date, deadline: row.deadline };
}

function createSprintService({ repository = createSprintRepository() } = {}) {
  async function requireProject(workspaceId, projectId) { if (!(await repository.findProject(projectId, workspaceId))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND'); }
  async function requireSprint(workspaceId, projectId, sprintId) { const sprint = await repository.findSprint(sprintId, projectId, workspaceId); if (!sprint) throw new AppError(404, 'Sprint not found', 'SPRINT_NOT_FOUND'); return sprint; }
  async function listSprints(workspaceId, projectId) { await requireProject(workspaceId, projectId); return { sprints: (await repository.listSprints(projectId, workspaceId)).map(publicSprint) }; }
  async function getSprint(workspaceId, projectId, sprintId) { return { sprint: publicSprint(await requireSprint(workspaceId, projectId, sprintId)) }; }
  async function createSprint(workspaceId, projectId, userId, role, input) {
    assertManager(role); const fields = validateSprintInput(input, {}, true); await requireProject(workspaceId, projectId);
    const id = await repository.transaction(async (tx) => {
      if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
      if (fields.status === 'Active' && await tx.findActiveSprintForUpdate(projectId)) throw new AppError(409, 'This project already has an active sprint', 'ACTIVE_SPRINT_EXISTS');
      return tx.createSprint({ projectId, createdBy: userId, goal: null, retrospectiveNote: null, ...fields });
    });
    return getSprint(workspaceId, projectId, id);
  }
  async function updateSprint(workspaceId, projectId, sprintId, role, input) {
    assertManager(role); const current = await requireSprint(workspaceId, projectId, sprintId); const fields = validateSprintInput(input, current, false);
    await repository.transaction(async (tx) => {
      if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
      if (!(await tx.findSprint(sprintId, projectId, workspaceId))) throw new AppError(404, 'Sprint not found', 'SPRINT_NOT_FOUND');
      if (fields.status === 'Active' && await tx.findActiveSprintForUpdate(projectId)) {
        const active = await tx.findActiveSprintForUpdate(projectId);
        if (Number(active.id) !== Number(sprintId)) throw new AppError(409, 'This project already has an active sprint', 'ACTIVE_SPRINT_EXISTS');
      }
      await tx.updateSprint({ sprintId, projectId, fields });
    });
    return getSprint(workspaceId, projectId, sprintId);
  }
  async function deleteSprint(workspaceId, projectId, sprintId, role) {
    assertManager(role); await repository.transaction(async (tx) => { if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND'); if (!(await tx.findSprint(sprintId, projectId, workspaceId))) throw new AppError(404, 'Sprint not found', 'SPRINT_NOT_FOUND'); await tx.deleteSprint(sprintId, projectId); }); return { message: 'Sprint deleted' };
  }
  async function listTasks(workspaceId, projectId, sprintId) { await requireSprint(workspaceId, projectId, sprintId); return { tasks: (await repository.listSprintTasks(sprintId, projectId, workspaceId)).map(publicTask) }; }
  async function addTask(workspaceId, projectId, sprintId, taskId, userId, role) {
    assertManager(role);
    try {
      await repository.transaction(async (tx) => {
        if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
        if (!(await tx.findSprint(sprintId, projectId, workspaceId))) throw new AppError(404, 'Sprint not found', 'SPRINT_NOT_FOUND');
        if (!(await tx.findTask(taskId, projectId, true))) throw new AppError(404, 'Task does not belong to this project', 'TASK_PROJECT_MISMATCH');
        if (await tx.findSprintTask(taskId, true)) throw new AppError(409, 'Task is already assigned to a sprint', 'TASK_ALREADY_IN_SPRINT');
        await tx.addSprintTask({ sprintId, taskId, addedBy: userId });
      });
    } catch (error) { if (isDuplicate(error)) throw new AppError(409, 'Task is already assigned to a sprint', 'TASK_ALREADY_IN_SPRINT'); throw error; }
    return { message: 'Task added to sprint' };
  }
  async function removeTask(workspaceId, projectId, sprintId, taskId, role) { assertManager(role); await requireSprint(workspaceId, projectId, sprintId); const removed = await repository.removeSprintTask(sprintId, taskId); if (!removed) throw new AppError(404, 'Task is not assigned to this sprint', 'SPRINT_TASK_NOT_FOUND'); return { message: 'Task removed from sprint' }; }
  async function board(workspaceId, projectId, sprintId) { const tasks = (await repository.listSprintTasks(sprintId, projectId, workspaceId)).map(publicTask); return { board: { 'To Do': tasks.filter((task) => task.status === 'To Do'), 'In Progress': tasks.filter((task) => task.status === 'In Progress'), 'In Review': tasks.filter((task) => task.status === 'In Review'), Done: tasks.filter((task) => task.status === 'Done') } }; }
  async function review(workspaceId, projectId, sprintId) { const sprint = await requireSprint(workspaceId, projectId, sprintId); const row = await repository.review(sprintId, projectId, workspaceId); const total = Number(row.total_tasks || 0); const completed = Number(row.completed_tasks || 0); return { review: { sprintId: Number(sprintId), total_tasks: total, completed_tasks: completed, remaining_tasks: total - completed, progress_percentage: total === 0 ? 0 : Math.round((completed / total) * 100), retrospective_note: sprint.retrospective_note } }; }
  async function updateRetrospective(workspaceId, projectId, sprintId, role, note) { assertManager(role); if (note !== null && typeof note !== 'string') throw new AppError(422, 'retrospective_note must be a string or null', 'INVALID_RETROSPECTIVE'); if (typeof note === 'string' && note.length > 10000) throw new AppError(422, 'retrospective_note must be at most 10000 characters', 'INVALID_RETROSPECTIVE'); const normalizedNote = note === null || note === '' ? null : note; await requireSprint(workspaceId, projectId, sprintId); await repository.transaction(async (tx) => { if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND'); await tx.updateSprint({ sprintId, projectId, fields: { retrospectiveNote: normalizedNote } }); }); return getSprint(workspaceId, projectId, sprintId); }
  return { listSprints, getSprint, createSprint, updateSprint, deleteSprint, listTasks, addTask, removeTask, board, review, updateRetrospective };
}

module.exports = { createSprintService, publicSprint, publicTask, validateSprintInput };
