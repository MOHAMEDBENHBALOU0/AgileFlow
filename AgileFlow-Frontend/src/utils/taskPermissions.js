export const CURRENT_USER_ID = 'member-alex';

export function getMembership(workspace, userId = CURRENT_USER_ID) {
  return workspace?.members?.find((member) => member.id === userId) || null;
}

export function canManageTasks(workspace, userId) {
  const membership = getMembership(workspace, userId);
  return membership?.role === 'Owner' || membership?.role === 'Admin';
}

export function canUpdateTaskStatus(task, workspace, userId) {
  const membership = getMembership(workspace, userId);
  return canManageTasks(workspace, userId) || (membership?.role === 'Member' && task.assigneeId === userId);
}

export function canContributeToTask(workspace, userId) {
  return Boolean(getMembership(workspace, userId));
}
