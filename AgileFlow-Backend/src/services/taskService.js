const { createTaskRepository } = require('../models/taskModel');
const { AppError } = require('../utils/appError');
const fs = require('fs');
const { hasSameExtension, sanitizeOriginalName, storagePath, validateStoredFile } = require('../config/upload');
const { removeUnusedAttachments } = require('./fileCleanup');

const PRIORITIES = new Set(['Low', 'Medium', 'High']);
const STATUSES = new Set(['To Do', 'In Progress', 'In Review', 'Done']);

function validateDate(value, field, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new AppError(422, `${field} is required`, `INVALID_${field.toUpperCase()}`);
    return null;
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError(422, `${field} must use YYYY-MM-DD format`, `INVALID_${field.toUpperCase()}`);
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new AppError(422, `${field} must be a valid date`, `INVALID_${field.toUpperCase()}`);
  return value;
}

function validateTaskInput(input, existing = {}, create = false) {
  const fields = {};
  if (input.title !== undefined) {
    if (typeof input.title !== 'string' || input.title.trim().length < 1 || input.title.trim().length > 240) throw new AppError(422, 'title must be 1 to 240 characters', 'INVALID_TITLE');
    fields.title = input.title.trim();
  } else if (create) throw new AppError(422, 'title is required', 'INVALID_TITLE');
  if (input.description !== undefined) {
    if (input.description !== null && (typeof input.description !== 'string' || input.description.length > 5000)) throw new AppError(422, 'description must be at most 5000 characters', 'INVALID_DESCRIPTION');
    fields.description = input.description;
  }
  if (input.priority !== undefined) {
    if (!PRIORITIES.has(input.priority)) throw new AppError(422, 'priority must be Low, Medium, or High', 'INVALID_PRIORITY');
    fields.priority = input.priority;
  } else if (create) fields.priority = 'Medium';
  if (input.status !== undefined) {
    if (!STATUSES.has(input.status)) throw new AppError(422, 'status must be To Do, In Progress, In Review, or Done', 'INVALID_STATUS');
    fields.status = input.status;
  } else if (create) fields.status = 'To Do';
  if (input.assignee_id !== undefined) {
    if (!Number.isInteger(Number(input.assignee_id)) || Number(input.assignee_id) < 1) throw new AppError(422, 'assignee_id must be a positive integer', 'INVALID_ASSIGNEE');
    fields.assigneeId = Number(input.assignee_id);
  } else if (create) throw new AppError(422, 'assignee_id is required', 'INVALID_ASSIGNEE');
  if (input.start_date !== undefined || create) fields.startDate = validateDate(input.start_date, 'start_date', create);
  if (input.deadline !== undefined || create) fields.deadline = validateDate(input.deadline, 'deadline');
  const start = fields.startDate || existing.start_date;
  const deadline = fields.deadline !== undefined ? fields.deadline : existing.deadline;
  if (deadline && start && deadline < start) throw new AppError(422, 'deadline must be on or after start_date', 'INVALID_DATE_RANGE');
  return fields;
}

function publicTask(row) {
  return {
    id: Number(row.id), projectId: Number(row.project_id), title: row.title, description: row.description,
    priority: row.priority, status: row.status, assignee: { id: Number(row.assignee_id), fullName: row.assignee_name, email: row.assignee_email, avatarUrl: row.assignee_avatar_url || null },
    start_date: formatCalendarDate(row.start_date), deadline: formatCalendarDate(row.deadline), createdAt: row.created_at, updatedAt: row.updated_at
  };
}

function publicComment(row) {
  return { id: Number(row.id), taskId: Number(row.task_id), authorId: Number(row.author_id), authorName: row.author_name, authorAvatarUrl: row.author_avatar_url || null, body: row.body, createdAt: row.created_at, updatedAt: row.updated_at };
}

function publicAttachment(row) {
  return { id: Number(row.id), taskId: Number(row.task_id), uploadedBy: Number(row.uploaded_by), uploaderName: row.uploader_name, fileName: row.file_name, mimeType: row.mime_type, storageKey: row.storage_key, fileSize: row.file_size === null ? null : Number(row.file_size), createdAt: row.created_at };
}

function assertManager(role) {
  if (!['Owner', 'Admin'].includes(role)) throw new AppError(403, 'Insufficient workspace permissions', 'INSUFFICIENT_ROLE');
}

function formatCalendarDate(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return value;
}

function createTaskService({ repository = createTaskRepository(), notificationService = null, realtime = null } = {}) {
  async function requireProject(workspaceId, projectId) {
    const project = await repository.findProject(projectId, workspaceId);
    if (!project) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    return project;
  }

  async function requireTask(workspaceId, projectId, taskId) {
    const task = await repository.findTask(taskId, projectId, workspaceId);
    if (!task) throw new AppError(404, 'Task not found', 'TASK_NOT_FOUND');
    return task;
  }

  async function ensureAssignee(workspaceId, assigneeId) {
    if (!(await repository.findMembership(workspaceId, assigneeId))) throw new AppError(422, 'Assignee must belong to the workspace', 'INVALID_ASSIGNEE');
  }

  // Tasks stay assigned after somebody leaves, but only members may be told about them.
  async function assigneeToNotify(workspaceId, assigneeId, actorUserId) {
    if (!notificationService || Number(assigneeId) === Number(actorUserId)) return false;
    return Boolean(await repository.findMembership(workspaceId, assigneeId));
  }

  async function listTasks(workspaceId, projectId) {
    await requireProject(workspaceId, projectId);
    return { tasks: (await repository.listTasks(projectId, workspaceId)).map(publicTask) };
  }

  async function getTask(workspaceId, projectId, taskId) { return { task: publicTask(await requireTask(workspaceId, projectId, taskId)) }; }

  async function createTask(workspaceId, projectId, actorUserId, role, input) {
    assertManager(role);
    const fields = validateTaskInput(input, {}, true);
    await requireProject(workspaceId, projectId);
    await ensureAssignee(workspaceId, fields.assigneeId);
    const id = await repository.transaction(async (tx) => {
      if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
      if (!(await tx.findMembership(workspaceId, fields.assigneeId))) throw new AppError(422, 'Assignee must belong to the workspace', 'INVALID_ASSIGNEE');
      return tx.createTask({ projectId, ...fields });
    });
    const result = await getTask(workspaceId, projectId, id);
    if (notificationService && Number(fields.assigneeId) !== Number(actorUserId)) await notificationService.createNotification({ recipientUserId: fields.assigneeId, type: 'task_assigned', title: 'Task assigned', message: `You were assigned “${result.task.title}”.`, relatedType: 'task', relatedId: result.task.id, workspaceId, projectId, taskId: result.task.id, dedupeKey: `task_assigned:${result.task.id}:${fields.assigneeId}` });
    return result;
  }

  async function updateTask(workspaceId, projectId, taskId, actorUserId, role, input) {
    const current = await requireTask(workspaceId, projectId, taskId);
    if (role === 'Member') {
      if (Number(current.assignee_id) !== Number(actorUserId)) throw new AppError(403, 'Members can only update their assigned tasks', 'TASK_NOT_ASSIGNED');
      const keys = Object.keys(input);
      if (keys.length !== 1 || keys[0] !== 'status') throw new AppError(403, 'Members can only update task status', 'TASK_STATUS_ONLY');
    } else assertManager(role);
    const fields = validateTaskInput(input, current, false);
    if (role === 'Member' && fields.status === undefined) throw new AppError(422, 'status is required', 'INVALID_STATUS');
    if (fields.assigneeId !== undefined) await ensureAssignee(workspaceId, fields.assigneeId);
    await repository.transaction(async (tx) => {
      if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
      const locked = await tx.findTask(taskId, projectId, workspaceId, true);
      if (!locked) throw new AppError(404, 'Task not found', 'TASK_NOT_FOUND');
      if (role === 'Member' && Number(locked.assignee_id) !== Number(actorUserId)) throw new AppError(403, 'Members can only update their assigned tasks', 'TASK_NOT_ASSIGNED');
      if (fields.assigneeId !== undefined && !(await tx.findMembership(workspaceId, fields.assigneeId))) throw new AppError(422, 'Assignee must belong to the workspace', 'INVALID_ASSIGNEE');
      await tx.updateTask({ taskId, projectId, fields });
    });
    const result = await getTask(workspaceId, projectId, taskId);
    if (realtime && fields.status !== undefined && fields.status !== current.status) {
      try { await realtime({ type: 'task:updated', workspaceId: Number(workspaceId), projectId: Number(projectId), taskId: Number(taskId), task: result.task }); } catch { /* realtime delivery must not fail the persisted update */ }
    }
    if (notificationService) {
      if (fields.assigneeId !== undefined && Number(fields.assigneeId) !== Number(actorUserId) && Number(fields.assigneeId) !== Number(current.assignee_id)) await notificationService.createNotification({ recipientUserId: fields.assigneeId, type: 'task_assigned', title: 'Task assigned', message: `You were assigned “${result.task.title}”.`, relatedType: 'task', relatedId: result.task.id, workspaceId, projectId, taskId: result.task.id, dedupeKey: `task_assigned:${result.task.id}:${fields.assigneeId}:${result.task.updatedAt || Date.now()}` });
      if (fields.status !== undefined && fields.status !== current.status && await assigneeToNotify(workspaceId, current.assignee_id, actorUserId)) await notificationService.createNotification({ recipientUserId: current.assignee_id, type: 'task_status_changed', title: 'Task status changed', message: `“${result.task.title}” is now ${result.task.status}.`, relatedType: 'task', relatedId: result.task.id, workspaceId, projectId, taskId: result.task.id, dedupeKey: `task_status_changed:${result.task.id}:${result.task.status}:${result.task.updatedAt || Date.now()}` });
    }
    return result;
  }

  async function deleteTask(workspaceId, projectId, taskId, role) {
    assertManager(role);
    const attachments = await repository.transaction(async (tx) => {
      if (!(await tx.findProject(projectId, workspaceId, true))) throw new AppError(404, 'Project not found', 'PROJECT_NOT_FOUND');
      if (!(await tx.findTask(taskId, projectId, workspaceId, true))) throw new AppError(404, 'Task not found', 'TASK_NOT_FOUND');
      const owned = await tx.listAttachments(taskId);
      await tx.deleteTask(taskId, projectId);
      return owned;
    });
    await removeUnusedAttachments(repository, attachments.map((item) => item.storage_key));
    return { message: 'Task deleted' };
  }

  async function listComments(workspaceId, projectId, taskId) { await requireTask(workspaceId, projectId, taskId); return { comments: (await repository.listComments(taskId)).map(publicComment) }; }
  async function addComment(workspaceId, projectId, taskId, authorId, body) {
    const task = await requireTask(workspaceId, projectId, taskId);
    if (typeof body !== 'string' || body.trim().length < 1 || body.length > 5000) throw new AppError(422, 'body must be 1 to 5000 characters', 'INVALID_COMMENT');
    const id = await repository.createComment({ taskId, authorId, body: body.trim() });
    const comments = await repository.listComments(taskId);
    const comment = publicComment(comments.find((item) => Number(item.id) === Number(id)) || { id, task_id: taskId, author_id: authorId, body: body.trim(), created_at: null, updated_at: null });
    if (realtime) { try { await realtime({ type: 'task:comment_added', workspaceId: Number(workspaceId), projectId: Number(projectId), taskId: Number(taskId), comment }); } catch { /* realtime delivery must not fail the persisted comment */ } }
    if (await assigneeToNotify(workspaceId, task.assignee_id, authorId)) await notificationService.createNotification({ recipientUserId: task.assignee_id, type: 'comment_added', title: 'New task comment', message: `A new comment was added to “${task.title}”.`, relatedType: 'task', relatedId: taskId, workspaceId, projectId, taskId, dedupeKey: `comment_added:${comment.id}:${task.assignee_id}` });
    return { comment };
  }

  async function listAttachments(workspaceId, projectId, taskId) { await requireTask(workspaceId, projectId, taskId); return { attachments: (await repository.listAttachments(taskId)).map(publicAttachment) }; }
  async function addAttachment(workspaceId, projectId, taskId, userId, input = {}, uploadedFile = null) {
    try {
      await requireTask(workspaceId, projectId, taskId);
      // Phones upload a cached copy, so the real name can be sent beside the file as file_name.
      const fileName = uploadedFile ? sanitizeOriginalName(input.file_name || uploadedFile.originalname) : input.file_name;
      if (uploadedFile && !hasSameExtension(fileName, uploadedFile.originalname)) throw new AppError(422, 'File name does not match the uploaded file type', 'INVALID_FILE_TYPE');
      if (typeof fileName !== 'string' || fileName.trim().length < 1 || fileName.length > 255) throw new AppError(422, 'file_name is required and must be at most 255 characters', 'INVALID_ATTACHMENT');
      const mimeType = uploadedFile ? uploadedFile.mimetype : (input.mime_type === undefined ? null : input.mime_type);
      const storageKey = uploadedFile ? uploadedFile.filename : (input.storage_key === undefined ? null : input.storage_key);
      const fileSize = uploadedFile ? uploadedFile.size : (input.file_size === undefined || input.file_size === null ? null : Number(input.file_size));
      if (mimeType !== null && (typeof mimeType !== 'string' || mimeType.length > 255)) throw new AppError(422, 'mime_type is invalid', 'INVALID_ATTACHMENT');
      if (storageKey !== null && (typeof storageKey !== 'string' || storageKey.length > 1024)) throw new AppError(422, 'storage_key is invalid', 'INVALID_ATTACHMENT');
      // Metadata-only records must not point at a file that belongs to another attachment.
      if (!uploadedFile && storageKey && storagePath(storageKey) && fs.existsSync(storagePath(storageKey))) throw new AppError(422, 'storage_key is invalid', 'INVALID_ATTACHMENT');
      if (fileSize !== null && (!Number.isSafeInteger(fileSize) || fileSize < 0)) throw new AppError(422, 'file_size must be a non-negative integer', 'INVALID_ATTACHMENT');
      if (uploadedFile && !(await validateStoredFile(uploadedFile.path, fileName))) throw new AppError(422, 'File content does not match its declared type', 'INVALID_FILE_TYPE');
      const created = await repository.transaction(async (tx) => {
        const id = await tx.createAttachment({ taskId, uploadedBy: userId, fileName: fileName.trim(), mimeType, storageKey, fileSize });
        const row = tx.findAttachment ? await tx.findAttachment(id, taskId) : null;
        return { id, row };
      });
      return { attachment: publicAttachment(created.row || { id: created.id, task_id: taskId, uploaded_by: userId, file_name: fileName.trim(), mime_type: mimeType, storage_key: storageKey, file_size: fileSize, created_at: null }) };
    } catch (error) {
      if (uploadedFile && uploadedFile.path) await fs.promises.unlink(uploadedFile.path).catch(() => {});
      throw error;
    }
  }
  async function deleteAttachment(workspaceId, projectId, taskId, attachmentId, role) {
    assertManager(role);
    await requireTask(workspaceId, projectId, taskId);
    const attachment = repository.findAttachment ? await repository.findAttachment(attachmentId, taskId) : null;
    const deleted = await repository.deleteAttachment(attachmentId, taskId);
    if (!deleted) throw new AppError(404, 'Attachment not found', 'ATTACHMENT_NOT_FOUND');
    await removeUnusedAttachments(repository, [attachment?.storage_key]);
    return { message: 'Attachment deleted' };
  }

  async function downloadAttachment(workspaceId, projectId, taskId, attachmentId) {
    await requireTask(workspaceId, projectId, taskId);
    if (!repository.findAttachment) throw new AppError(404, 'Attachment not found', 'ATTACHMENT_NOT_FOUND');
    const attachment = await repository.findAttachment(attachmentId, taskId);
    if (!attachment) throw new AppError(404, 'Attachment not found', 'ATTACHMENT_NOT_FOUND');
    const filePath = storagePath(attachment.storage_key);
    if (!filePath || !fs.existsSync(filePath)) throw new AppError(404, 'Attachment file not found', 'ATTACHMENT_FILE_NOT_FOUND');
    return { path: filePath, fileName: attachment.file_name, mimeType: attachment.mime_type };
  }

  return { listTasks, getTask, createTask, updateTask, deleteTask, listComments, addComment, listAttachments, addAttachment, deleteAttachment, downloadAttachment };
}

module.exports = { createTaskService, publicTask, publicComment, publicAttachment, validateTaskInput, formatCalendarDate };
