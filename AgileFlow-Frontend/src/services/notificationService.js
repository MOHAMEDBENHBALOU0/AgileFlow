export function normalizeNotification(notification) {
  const source = notification && typeof notification === 'object' ? notification : {};
  return {
    ...source,
    id: Number(source.id || 0), recipientUserId: Number(source.recipientUserId || 0),
    title: source.title || 'Notification', message: source.message || '',
    readAt: source.readAt || source.read_at || null,
    relatedId: source.relatedId == null ? null : Number(source.relatedId),
    workspaceId: source.workspaceId == null ? null : Number(source.workspaceId),
    projectId: source.projectId == null ? null : Number(source.projectId),
    taskId: source.taskId == null ? null : Number(source.taskId),
    conversationId: source.conversationId == null ? null : Number(source.conversationId),
  };
}

// A push without a recipient, such as one sent from Expo's test page, is for whoever is signed in.
export function isMeantFor(data, userId) {
  return data?.recipientUserId == null || Number(data.recipientUserId) === Number(userId);
}

export function getNotificationApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  return error?.message || 'Notifications are unavailable. Please try again.';
}
