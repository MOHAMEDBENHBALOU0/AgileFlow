const { createProjectRepository } = require('../models/projectModel');
const { AppError } = require('../utils/appError');
const fs = require('fs');
const { imageStoragePath, validateImage } = require('../config/imageUpload');

const STATUS = { active: 'Active', completed: 'Completed', on_hold: 'On Hold' };
const PRIORITY = { low: 'Low', medium: 'Medium', high: 'High' };

function isDuplicateError(error) { return error && error.code === 'ER_DUP_ENTRY'; }

function validateDate(value, field, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new AppError(422, `${field} is required`, `INVALID_${field.toUpperCase()}`);
    return null;
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(422, `${field} must be a valid date in YYYY-MM-DD format`, `INVALID_${field.toUpperCase()}`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(422, `${field} must be a valid date in YYYY-MM-DD format`, `INVALID_${field.toUpperCase()}`);
  }
  return value;
}

function validateProjectInput(input, existing = {}) {
  const fields = {};
  if (input.name !== undefined) {
    if (typeof input.name !== 'string' || input.name.trim().length < 1 || input.name.trim().length > 180) throw new AppError(422, 'name is required and must be 1 to 180 characters', 'INVALID_NAME');
    fields.name = input.name.trim();
  } else if (!existing.name) throw new AppError(422, 'name is required', 'INVALID_NAME');
  if (input.description !== undefined) {
    if (input.description !== null && (typeof input.description !== 'string' || input.description.length > 5000)) throw new AppError(422, 'description must be at most 5000 characters', 'INVALID_DESCRIPTION');
    fields.description = input.description;
  }
  if (input.image !== undefined) {
    if (input.image !== null && (typeof input.image !== 'string' || input.image.length > 2048)) throw new AppError(422, 'image must be at most 2048 characters', 'INVALID_IMAGE');
    fields.image = input.image;
  }
  if (input.start_date !== undefined || !existing.id) fields.startDate = validateDate(input.start_date, 'start_date', !existing.id);
  if (input.deadline !== undefined) fields.deadline = validateDate(input.deadline, 'deadline');
  if (input.status !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(STATUS, input.status)) throw new AppError(422, 'status must be active, completed, or on_hold', 'INVALID_STATUS');
    fields.status = STATUS[input.status];
  }
  if (input.priority !== undefined) {
    if (!Object.prototype.hasOwnProperty.call(PRIORITY, input.priority)) throw new AppError(422, 'priority must be low, medium, or high', 'INVALID_PRIORITY');
    fields.priority = PRIORITY[input.priority];
  }
  if (Object.prototype.hasOwnProperty.call(input, 'progress')) throw new AppError(422, 'progress is calculated automatically and cannot be edited', 'PROGRESS_READ_ONLY');
  const start = fields.startDate || existing.start_date;
  const deadline = fields.deadline !== undefined ? fields.deadline : existing.deadline;
  if (deadline && start && deadline < start) throw new AppError(422, 'deadline must be on or after start_date', 'INVALID_DATE_RANGE');
  return fields;
}

function publicProject(row) {
  const total = Number(row.task_count || 0);
  const done = Number(row.completed_task_count || 0);
  return {
    id: Number(row.id), workspaceId: Number(row.workspace_id), name: row.name, description: row.description,
    image: row.image_url, start_date: row.start_date, deadline: row.deadline,
    status: String(row.status).toLowerCase().replace(' ', '_'), priority: String(row.priority).toLowerCase(),
    progress: total === 0 ? 0 : Math.round((done / total) * 100), createdBy: Number(row.created_by),
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

function createProjectService({ repository = createProjectRepository() } = {}) {
  async function getProject(workspaceId, projectId) {
    const row = projectId === undefined ? await repository.findProjectByWorkspace(workspaceId) : await repository.findProjectById(projectId, workspaceId);
    if (!row) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    return { project: publicProject(row) };
  }

  async function listProjects(workspaceId) {
    const row = await repository.findProjectByWorkspace(workspaceId);
    return { projects: row ? [publicProject(row)] : [] };
  }

  async function createProject(workspaceId, userId, input) {
    const fields = validateProjectInput(input);
    const numericWorkspaceId = Number(workspaceId);
    const numericUserId = Number(userId);
    if (!Number.isInteger(numericWorkspaceId) || numericWorkspaceId < 1) {
      throw new AppError(422, 'workspaceId must be a positive integer', 'INVALID_WORKSPACE_ID');
    }
    if (!Number.isInteger(numericUserId) || numericUserId < 1) {
      throw new AppError(401, 'Authenticated user was not found', 'USER_NOT_FOUND');
    }

    // Build the complete persistence payload here. The repository must never
    // receive undefined values for optional columns or the authenticated user.
    const project = {
      workspaceId: numericWorkspaceId,
      name: fields.name,
      description: fields.description === undefined ? null : fields.description,
      image: fields.image === undefined ? null : fields.image,
      startDate: fields.startDate,
      deadline: fields.deadline === undefined ? null : fields.deadline,
      status: fields.status === undefined ? 'Active' : fields.status,
      priority: fields.priority === undefined ? 'Medium' : fields.priority,
      createdBy: numericUserId
    };

    try {
      const id = await repository.transaction(async (tx) => {
        if (!(await tx.lockWorkspace(numericWorkspaceId))) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
        if (await tx.findProjectByWorkspace(numericWorkspaceId)) throw new AppError(409, 'This workspace already has a project', 'PROJECT_ALREADY_EXISTS');
        return tx.createProject(project);
      });
      return getProject(numericWorkspaceId, id);
    } catch (error) {
      if (isDuplicateError(error)) throw new AppError(409, 'This workspace already has a project', 'PROJECT_ALREADY_EXISTS');
      throw error;
    }
  }

  async function updateProject(workspaceId, projectId, input) {
    const current = await repository.findProjectById(projectId, workspaceId);
    if (!current) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    const fields = validateProjectInput(input, { ...current, id: current.id });
    await repository.transaction(async (tx) => {
      if (!(await tx.lockWorkspace(workspaceId))) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
      await tx.updateProject({ projectId, workspaceId, fields });
    });
    return getProject(workspaceId, projectId);
  }

  async function uploadProjectImage(workspaceId, projectId, uploadedFile) {
    if (!uploadedFile || !(await validateImage(uploadedFile.path, uploadedFile.originalname))) {
      if (uploadedFile?.path) await fs.promises.unlink(uploadedFile.path).catch(() => {});
      throw new AppError(422, 'Image content does not match its declared type', 'INVALID_IMAGE_TYPE');
    }
    const current = await repository.findProjectById(projectId, workspaceId);
    if (!current) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    await repository.updateProject({ projectId, workspaceId, fields: { image: `/media/images/${uploadedFile.filename}` } });
    const oldPath = imageStoragePath(String(current.image_url || '').replace('/media/images/', ''));
    if (oldPath) await fs.promises.unlink(oldPath).catch(() => {});
    return getProject(workspaceId, projectId);
  }

  return { createProject, listProjects, getProject, updateProject, uploadProjectImage };
}

module.exports = { createProjectService, publicProject, validateProjectInput };
