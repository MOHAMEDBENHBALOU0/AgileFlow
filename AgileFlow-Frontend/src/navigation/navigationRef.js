import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export function navigateFromNotification(data) {
  if (!navigationRef.isReady()) return false;
  if (data?.relatedType === 'conversation' && data.relatedId) navigationRef.navigate('ChatConversation', { conversationId: Number(data.relatedId), workspaceId: data.workspaceId == null ? undefined : Number(data.workspaceId) });
  else if (data?.relatedType === 'task' && data.relatedId) navigationRef.navigate('TaskDetails', { taskId: Number(data.relatedId), workspaceId: data.workspaceId == null ? undefined : Number(data.workspaceId), projectId: data.projectId == null ? undefined : Number(data.projectId) });
  else if (data?.relatedType === 'workspace' && data.relatedId) navigationRef.navigate('ChatHome', { workspaceId: Number(data.relatedId) });
  else navigationRef.navigate('Notifications');
  return true;
}
