const STATUS_LABELS = { active: 'Active', completed: 'Completed', on_hold: 'On Hold' };
const PRIORITY_LABELS = { low: 'Low', medium: 'Medium', high: 'High' };

export function normalizeProject(project) {
  const status = String(project.status || '').toLowerCase();
  const priority = String(project.priority || '').toLowerCase();
  return {
    ...project,
    id: Number(project.id),
    workspaceId: Number(project.workspaceId),
    description: project.description || '',
    image: normalizeImageUrl(project.image),
    startDate: project.start_date || project.startDate || '',
    deadline: project.deadline || '',
    status: STATUS_LABELS[status] || project.status,
    priority: PRIORITY_LABELS[priority] || project.priority,
    progress: Number(project.progress || 0),
    tasks: [],
  };
}

function enumValue(value, values) {
  const normalized = String(value || '').toLowerCase().replace(/\s+/g, '_');
  return values[normalized] || normalized;
}

export function toProjectPayload(data, partial = false) {
  const payload = {};
  const fields = ['name', 'description', 'image', 'startDate', 'deadline', 'status', 'priority'];
  fields.forEach((field) => {
    if (partial && data[field] === undefined) return;
    if (field === 'startDate') payload.start_date = data[field] || null;
    else if (field === 'status') payload.status = enumValue(data[field], { active: 'active', completed: 'completed', on_hold: 'on_hold' });
    else if (field === 'priority') payload.priority = enumValue(data[field], { low: 'low', medium: 'medium', high: 'high' });
    else payload[field] = data[field] === '' ? null : data[field];
  });
  return payload;
}

export function getProjectApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) {
    return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  }
  return error?.message || 'Something went wrong. Please try again.';
}
import { API_BASE_URL } from '../config/env';

function normalizeImageUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}${String(value).startsWith('/') ? value : `/${value}`}`;
}
