import { CommonActions, createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// Goes back to the dashboard when any open screen belongs to a workspace that is gone.
export function leaveWorkspaceScreens(workspaceId) {
  if (!navigationRef.isReady()) return;
  const isOpen = navigationRef.getRootState()?.routes.some((route) => Number(route.params?.workspaceId) === Number(workspaceId));
  if (isOpen) navigationRef.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'WorkspaceDashboard' }] }));
}

export function navigateFromNotification(data) {
  if (!navigationRef.isReady()) return false;
  if (data?.relatedType === 'conversation' && data.relatedId) navigationRef.navigate('ChatConversation', { conversationId: Number(data.relatedId), workspaceId: data.workspaceId == null ? undefined : Number(data.workspaceId) });
  else if (data?.relatedType === 'task' && data.relatedId) navigationRef.navigate('TaskDetails', { taskId: Number(data.relatedId), workspaceId: data.workspaceId == null ? undefined : Number(data.workspaceId), projectId: data.projectId == null ? undefined : Number(data.projectId) });
  else if (data?.relatedType === 'workspace' && data.relatedId) navigationRef.navigate('ChatHome', { workspaceId: Number(data.relatedId) });
  else navigationRef.navigate('Notifications');
  return true;
}
