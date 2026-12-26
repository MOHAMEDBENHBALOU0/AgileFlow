import { CommonActions, createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// Goes back to the dashboard when any open screen belongs to a workspace that is gone.
export function leaveWorkspaceScreens(workspaceId) {
  if (!navigationRef.isReady()) return;
  const isOpen = navigationRef.getRootState()?.routes.some((route) => Number(route.params?.workspaceId) === Number(workspaceId));
  if (isOpen) navigationRef.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'WorkspaceDashboard' }] }));
}

function notificationTarget(data) {
  const id = (value) => (value == null ? undefined : Number(value));
  if (data?.relatedType === 'conversation' && data.relatedId) return ['ChatConversation', { conversationId: id(data.relatedId), workspaceId: id(data.workspaceId) }];
  if (data?.relatedType === 'task' && data.relatedId) return ['TaskDetails', { taskId: id(data.relatedId), workspaceId: id(data.workspaceId), projectId: id(data.projectId) }];
  // Somebody who was refused cannot open the workspace.
  if (data?.relatedType === 'workspace' && data.relatedId && data.type !== 'join_request_rejected') return ['ChatHome', { workspaceId: id(data.relatedId) }];
  return ['Notifications', undefined];
}

export function navigateFromNotification(data) {
  const [name, params] = notificationTarget(data);
  // The signed-in screens do not exist yet while the session is being restored.
  if (!navigationRef.isReady() || !navigationRef.getRootState()?.routeNames?.includes(name)) return false;
  navigationRef.navigate(name, params);
  return true;
}

let stopWaiting = null;
export function cancelPendingOpen() {
  stopWaiting?.();
  stopWaiting = null;
}

// A tap can start the app, so this waits until the screen it leads to exists.
export function openFromNotification(data) {
  cancelPendingOpen();
  if (navigateFromNotification(data)) return;
  const retry = () => { if (stopWaiting && navigateFromNotification(data)) cancelPendingOpen(); };
  const unsubscribe = ['ready', 'state'].map((event) => navigationRef.addListener(event, retry));
  stopWaiting = () => unsubscribe.forEach((stop) => stop());
}
