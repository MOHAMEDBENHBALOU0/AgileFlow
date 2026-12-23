import { extensionOf } from '../utils/fileNames';

const STATUS_VALUES = ['To Do', 'In Progress', 'In Review', 'Done'];
const PRIORITY_VALUES = ['Low', 'Medium', 'High'];

export function normalizeTask(task) {
  return {
    ...task,
    id: Number(task.id),
    workspaceId: task.workspaceId == null ? null : Number(task.workspaceId),
    projectId: Number(task.projectId),
    title: task.title || '',
    description: task.description || '',
    priority: PRIORITY_VALUES.includes(task.priority) ? task.priority : 'Medium',
    status: STATUS_VALUES.includes(task.status) ? task.status : 'To Do',
    assigneeId: task.assignee?.id == null ? null : Number(task.assignee.id),
    assignee: task.assignee ? {
      ...task.assignee,
      id: Number(task.assignee.id),
      name: task.assignee.fullName || '',
    } : null,
    startDate: task.start_date || task.startDate || '',
    deadline: task.deadline || '',
    comments: task.comments || [],
    attachments: task.attachments || [],
  };
}

export function normalizeComment(comment) {
  return {
    ...comment,
    id: Number(comment.id),
    taskId: Number(comment.taskId),
    authorId: Number(comment.authorId),
    authorName: comment.authorName || '',
    text: comment.body || comment.text || '',
  };
}

export function normalizeAttachment(attachment) {
  return {
    ...attachment,
    id: Number(attachment.id),
    taskId: Number(attachment.taskId),
    name: attachment.fileName || attachment.name || '',
    type: attachment.mimeType || attachment.type || 'Unknown type',
    fileSize: attachment.fileSize == null ? null : Number(attachment.fileSize),
    storageKey: attachment.storageKey || null,
    createdAt: attachment.createdAt || null,
  };
}

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const ATTACHMENT_MIME_BY_EXTENSION = Object.freeze({
  pdf: ['application/pdf'], png: ['image/png'], jpg: ['image/jpeg'], jpeg: ['image/jpeg'],
  doc: ['application/msword'], docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ppt: ['application/vnd.ms-powerpoint'], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  txt: ['text/plain'], csv: ['text/csv', 'application/csv', 'application/vnd.ms-excel'],
});

// Names some phones report for the same file types. Mirrors the server.
const MIME_ALIASES = {
  pdf: ['application/x-pdf'], jpg: ['image/jpg', 'image/pjpeg'], jpeg: ['image/jpg', 'image/pjpeg'],
  docx: ['application/zip', 'application/x-zip-compressed'], xlsx: ['application/zip', 'application/x-zip-compressed'], pptx: ['application/zip', 'application/x-zip-compressed'],
  csv: ['text/comma-separated-values', 'text/x-csv', 'text/plain'],
};

export function getAttachmentFileName(asset) {
  const explicitName = asset?.name || asset?.fileName || asset?.displayName;
  if (explicitName) return String(explicitName).split(/[\\/]/).pop();
  const uri = String(asset?.uri || asset?.fileCopyUri || '').split('?')[0];
  const uriName = uri.split(/[\\/]/).pop() || '';
  try { return decodeURIComponent(uriName); } catch { return uriName; }
}

function attachmentExtension(asset) {
  return getAttachmentFileName(asset).split('.').pop().toLowerCase();
}

// Cloud providers can hand over a name without extension. The type then tells which one is missing.
export function withKnownExtension(name, mimeType) {
  if (ATTACHMENT_MIME_BY_EXTENSION[extensionOf(name)]) return name;
  const type = String(mimeType || '').trim().toLowerCase();
  const extension = Object.keys(ATTACHMENT_MIME_BY_EXTENSION).find((key) => ATTACHMENT_MIME_BY_EXTENSION[key][0] === type);
  return extension && !extensionOf(name) ? `${name}.${extension}` : name;
}

function isGenericMimeType(mimeType) {
  return !mimeType || ['application/octet-stream', 'application/binary', 'binary/octet-stream', 'application/*', '*/*'].includes(String(mimeType).trim().toLowerCase());
}

export function getAttachmentMimeType(asset) {
  const extension = attachmentExtension(asset);
  const mimeType = String(asset?.mimeType || asset?.type || '').trim().toLowerCase();
  const standard = ATTACHMENT_MIME_BY_EXTENSION[extension]?.[0] || '';
  return isGenericMimeType(mimeType) || MIME_ALIASES[extension]?.includes(mimeType) ? standard : mimeType;
}

export function getAttachmentValidationError(asset, maxSize = MAX_ATTACHMENT_SIZE) {
  if (asset?.size != null && Number(asset.size) > maxSize) return 'File too large. Attachments must be 10 MB or smaller.';
  if (asset?.size === 0) return 'This file is empty. Choose another one.';
  const extension = attachmentExtension(asset);
  const allowedMimes = ATTACHMENT_MIME_BY_EXTENSION[extension];
  if (!allowedMimes) return 'Unsupported file format. Allowed formats: PDF, PNG, JPG, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT and CSV.';
  const mimeType = String(asset?.mimeType || asset?.type || '').trim().toLowerCase();
  if (!isGenericMimeType(mimeType) && !allowedMimes.includes(mimeType) && !MIME_ALIASES[extension]?.includes(mimeType)) return 'The content of this file does not match its name.';
  return '';
}

export function isSupportedAttachment(asset, maxSize = MAX_ATTACHMENT_SIZE) {
  return !getAttachmentValidationError(asset, maxSize);
}

export function formatAttachmentSize(size) {
  if (size == null || Number.isNaN(Number(size))) return 'Size unavailable';
  const value = Number(size);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function toTaskPayload(data, partial = false) {
  const payload = {};
  const fields = ['title', 'description', 'priority', 'status', 'assigneeId', 'startDate', 'deadline'];
  fields.forEach((field) => {
    if (partial && data[field] === undefined) return;
    if (field === 'assigneeId') payload.assignee_id = data[field] == null || data[field] === '' ? null : Number(data[field]);
    else if (field === 'startDate') payload.start_date = data[field] || null;
    else payload[field] = data[field] === '' ? null : data[field];
  });
  return payload;
}

export function getTaskApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) {
    return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  }
  return error?.message || 'Something went wrong. Please try again.';
}
