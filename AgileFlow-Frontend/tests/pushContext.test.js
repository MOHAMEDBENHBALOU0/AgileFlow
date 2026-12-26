import React from 'react';
import { AppState, Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { act, create } from 'react-test-renderer';
import { NotificationProvider, useNotifications } from '../src/context/NotificationContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { cancelPendingOpen, navigationRef, openFromNotification } from '../src/navigation/navigationRef';
import NotificationPreferencesScreen from '../src/screens/notification/NotificationPreferencesScreen';
import { enablePush, isPushAllowed, isPushSupported } from '../src/services/pushNotifications';

const mockHandlers = {};
jest.mock('socket.io-client', () => ({ io: () => ({ on: (event, handler) => { mockHandlers[event] = handler; }, connect: () => {}, disconnect: () => {} }) }));
jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/services/pushNotifications', () => ({ enablePush: jest.fn(), isPushAllowed: jest.fn(), isPushSupported: jest.fn() }));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(), addNotificationResponseReceivedListener: jest.fn(), addPushTokenListener: jest.fn(),
  getLastNotificationResponse: jest.fn(), clearLastNotificationResponse: jest.fn(),
}));

const screens = ['WorkspaceDashboard', 'TaskDetails', 'ChatConversation', 'ChatHome', 'Notifications'];
const push = (data, identifier = 'n1') => ({ request: { identifier, content: { data } } });
const tap = (data, identifier) => ({ notification: push(data, identifier) });
const task = { notificationId: 12, recipientUserId: 2, type: 'task_assigned', relatedType: 'task', relatedId: 9, workspaceId: 3, projectId: 4 };

let api; let session; let mounted; let context; let onTap; let onToken; let routes; let navigationEvents;
function Probe() { context = useNotifications(); return null; }
const tree = (child = <Probe />) => <NotificationProvider>{child}</NotificationProvider>;
async function render(element = tree()) { await act(async () => { if (mounted) mounted.update(element); else mounted = create(element); }); }
const appBecomes = (state) => act(async () => { AppState.addEventListener.mock.calls.filter(([event]) => event === 'change').forEach(([, listener]) => listener(state)); });

beforeEach(() => {
  jest.clearAllMocks();
  mounted = null; routes = screens; navigationEvents = {};
  isPushSupported.mockReturnValue(true); isPushAllowed.mockResolvedValue(true); enablePush.mockResolvedValue('enabled');
  Notifications.getLastNotificationResponse.mockReturnValue(null);
  Notifications.addNotificationResponseReceivedListener.mockImplementation((listener) => { onTap = listener; return { remove: jest.fn() }; });
  Notifications.addPushTokenListener.mockImplementation((listener) => { onToken = listener; return { remove: jest.fn() }; });
  jest.spyOn(navigationRef, 'isReady').mockImplementation(() => routes.length > 0);
  jest.spyOn(navigationRef, 'getRootState').mockImplementation(() => ({ routeNames: routes, routes: [] }));
  jest.spyOn(navigationRef, 'navigate').mockImplementation(() => {});
  jest.spyOn(navigationRef, 'addListener').mockImplementation((event, listener) => { navigationEvents[event] = listener; return () => { delete navigationEvents[event]; }; });
  api = {
    getAuthToken: jest.fn(async () => 'token'), markNotificationRead: jest.fn(async () => {}), listNotifications: jest.fn(async () => ({ notifications: [] })),
    getUnreadNotificationCount: jest.fn(async () => ({ count: 0 })), getNotificationPreferences: jest.fn(async () => ({ preferences: { comments: true } })),
  };
  session = { api, status: 'authenticated', user: { id: 2 } };
  useAuthentication.mockImplementation(() => session);
});
afterEach(async () => { await act(async () => { mounted?.unmount(); }); cancelPendingOpen(); });

test('a tap opens the task once, marks it read and is not repeated at the next sign-in', async () => {
  Notifications.getLastNotificationResponse.mockReturnValue(tap(task));
  await render();
  await act(async () => { onTap(tap(task)); });
  expect(navigationRef.navigate.mock.calls).toEqual([['TaskDetails', { taskId: 9, workspaceId: 3, projectId: 4 }]]);
  expect(api.markNotificationRead.mock.calls).toEqual([[12]]);
  expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
  await act(async () => { onTap(tap({ ...task, relatedId: 10 }, 'n2')); });
  expect(navigationRef.navigate).toHaveBeenLastCalledWith('TaskDetails', expect.objectContaining({ taskId: 10 }));
});

test('a tap waits for sign-in, and is ignored when somebody else signs in', async () => {
  session = { api, status: 'unauthenticated', user: null };
  await render();
  expect(enablePush).not.toHaveBeenCalled();
  Notifications.getLastNotificationResponse.mockReturnValue(tap(task));
  session = { api, status: 'authenticated', user: { id: 7 } };
  await render();
  expect(navigationRef.navigate).not.toHaveBeenCalled();
  expect(api.markNotificationRead).not.toHaveBeenCalled();
  expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
});

test('a tap that starts the app waits until its screen exists', () => {
  routes = [];
  openFromNotification(task);
  routes = ['Login'];
  navigationEvents.ready();
  expect(navigationRef.navigate).not.toHaveBeenCalled();
  routes = screens;
  navigationEvents.state();
  expect(navigationRef.navigate).toHaveBeenCalledTimes(1);
  expect(navigationEvents).toEqual({});
  routes = [];
  openFromNotification(task);
  cancelPendingOpen();
  expect(navigationEvents).toEqual({});
});

test.each([
  [{ relatedType: 'conversation', relatedId: 5, workspaceId: 3 }, ['ChatConversation', { conversationId: 5, workspaceId: 3 }]],
  [{ type: 'join_request_accepted', relatedType: 'workspace', relatedId: 3 }, ['ChatHome', { workspaceId: 3 }]],
  [{ type: 'join_request_rejected', relatedType: 'workspace', relatedId: 3 }, ['Notifications', undefined]],
  [{}, ['Notifications', undefined]],
])('%j opens the right screen', (data, target) => {
  openFromNotification(data);
  expect(navigationRef.navigate).toHaveBeenCalledWith(...target);
});

test('a push is shown while the app is open, except one for a previous user of the phone', async () => {
  await render();
  const { handleNotification } = Notifications.setNotificationHandler.mock.calls[0][0];
  expect(await handleNotification(push(task))).toMatchObject({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true });
  expect(await handleNotification(push({}))).toMatchObject({ shouldShowBanner: true });
  expect(await handleNotification(push({ ...task, recipientUserId: 7 }))).toMatchObject({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false });
});

test('registration follows token changes, the phone settings and a returning connection', async () => {
  await render();
  expect(enablePush.mock.calls).toEqual([[api, { ask: true }]]);
  await appBecomes('active');
  expect(enablePush).toHaveBeenCalledTimes(1);
  await act(async () => { onToken({ type: 'android', data: 'fcm-2' }); });
  expect(enablePush).toHaveBeenLastCalledWith(api, { devicePushToken: { type: 'android', data: 'fcm-2' } });

  isPushAllowed.mockResolvedValue(false); enablePush.mockResolvedValue('denied');
  await appBecomes('active');
  expect(context.pushStatus).toBe('denied');
  isPushAllowed.mockResolvedValue(true); enablePush.mockResolvedValue('failed');
  await appBecomes('active');
  expect(context.pushStatus).toBe('failed');
  enablePush.mockResolvedValue('enabled');
  await act(async () => { mockHandlers.connect(); });
  expect(context.pushStatus).toBe('enabled');
  const calls = enablePush.mock.calls.length;
  await act(async () => { mockHandlers.connect(); });
  expect(enablePush).toHaveBeenCalledTimes(calls);
});

test('the preferences screen says when push is off and how to turn it on', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  enablePush.mockResolvedValue('denied');
  await render(tree(<NotificationPreferencesScreen navigation={{ navigate: jest.fn(), goBack: jest.fn(), canGoBack: () => true }} />));
  expect(JSON.stringify(mounted.toJSON())).toContain('Notifications are turned off for AgileFlow on this phone.');
  const [button] = mounted.root.findAll((node) => node.props.children === 'Open settings' && typeof node.type === 'string');
  let pressable = button;
  while (!pressable.props.onPress) pressable = pressable.parent;
  await act(async () => { pressable.props.onPress(); });
  expect(openSettings).toHaveBeenCalled();
});
