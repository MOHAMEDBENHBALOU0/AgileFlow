import { API_BASE_URL } from '../config/env';

function normalizeImageUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}${String(value).startsWith('/') ? value : `/${value}`}`;
}

export function normalizeWorkspace(workspace) {
  return {
    ...workspace,
    id: Number(workspace.id),
    createdBy: Number(workspace.createdBy),
    imageUri: normalizeImageUrl(workspace.imageUrl),
    description: workspace.description || '',
    memberCount: workspace.memberCount == null ? 0 : Number(workspace.memberCount),
    avatarColor: '#2563EB',
  };
}

export function normalizeMember(member) {
  return {
    ...member,
    id: Number(member.id),
    name: member.fullName || '',
    role: member.role,
  };
}

export function normalizeJoinRequest(request) {
  return {
    ...request,
    id: Number(request.id),
    workspaceId: Number(request.workspaceId),
    userId: Number(request.userId),
    joinCodeId: request.joinCodeId == null ? null : Number(request.joinCodeId),
  };
}

export function normalizeJoinCode(code) {
  return {
    ...code,
    id: Number(code.id),
    workspaceId: Number(code.workspaceId),
    createdBy: Number(code.createdBy),
    maxUses: Number(code.maxUses),
    usageCount: Number(code.usageCount),
    isActive: Boolean(code.isActive),
  };
}

export function getApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) {
    return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  }
  return error?.message || 'Something went wrong. Please try again.';
}
