export const CURRENT_USER_ID = null;

export function getMembership(workspace, userId = CURRENT_USER_ID) {
  return workspace?.members?.find((member) => Number(member.id) === Number(userId)) || null;
}

export function canManageTasks(workspace, userId) {
  const membership = getMembership(workspace, userId);
  return membership?.role === 'Owner' || membership?.role === 'Admin';
}

export function canUpdateTaskStatus(task, workspace, userId) {
  const membership = getMembership(workspace, userId);
  return canManageTasks(workspace, userId) || (membership?.role === 'Member' && Number(task.assigneeId) === Number(userId));
}

export function canContributeToTask(workspace, userId) {
  return Boolean(getMembership(workspace, userId));
}
