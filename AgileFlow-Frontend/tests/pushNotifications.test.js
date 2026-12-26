import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { disablePush, enablePush } from '../src/services/pushNotifications';

jest.mock('expo', () => ({ isRunningInExpoGo: jest.fn(() => false) }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 }, IosAuthorizationStatus: { DENIED: 1, AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 },
  getPermissionsAsync: jest.fn(), requestPermissionsAsync: jest.fn(), setNotificationChannelAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(), unregisterForNotificationsAsync: jest.fn(),
}));

const TOKEN = 'ExponentPushToken[new]';
const granted = { status: 'granted', canAskAgain: true };
const undecided = { status: 'undetermined', canAskAgain: true };
const refused = { status: 'denied', canAskAgain: false };
let stored; let api; let steps;

beforeEach(() => {
  jest.resetAllMocks();
  Platform.OS = 'android';
  stored = null; steps = [];
  SecureStore.getItemAsync.mockImplementation(async () => stored);
  SecureStore.setItemAsync.mockImplementation(async (key, value) => { stored = value; });
  SecureStore.deleteItemAsync.mockImplementation(async () => { stored = null; });
  isRunningInExpoGo.mockReturnValue(false);
  Notifications.setNotificationChannelAsync.mockImplementation(async (id) => { steps.push(`channel ${id}`); });
  Notifications.getPermissionsAsync.mockResolvedValue(granted);
  Notifications.requestPermissionsAsync.mockImplementation(async () => { steps.push('ask'); return granted; });
  Notifications.getExpoPushTokenAsync.mockImplementation(async () => { steps.push('token'); return { data: TOKEN }; });
  Notifications.unregisterForNotificationsAsync.mockResolvedValue(undefined);
  api = { getAuthToken: jest.fn(() => 'session'), registerPushToken: jest.fn(async () => {}), unregisterPushToken: jest.fn(async () => {}) };
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

test('Android creates its channels, then asks, then registers', async () => {
  Notifications.getPermissionsAsync.mockResolvedValue(undecided);
  expect(await enablePush(api, { ask: true })).toBe('enabled');
  expect(steps).toEqual(['channel default', 'channel messages', 'ask', 'token']);
  expect(api.registerPushToken).toHaveBeenCalledWith(TOKEN, 'android');
  expect(stored).toBe(TOKEN);
});

test('iOS has no channels and accepts quiet permission', async () => {
  Platform.OS = 'ios';
  Notifications.getPermissionsAsync.mockResolvedValue({ status: 'undetermined', canAskAgain: true, ios: { status: 3 } });
  expect(await enablePush(api, { ask: true })).toBe('enabled');
  expect(steps).toEqual(['token']);
  expect(api.registerPushToken).toHaveBeenCalledWith(TOKEN, 'ios');
});

test('a refusal is respected, and ends an earlier registration', async () => {
  Notifications.getPermissionsAsync.mockResolvedValue(refused);
  stored = TOKEN;
  expect(await enablePush(api, { ask: true })).toBe('denied');
  expect(steps).not.toContain('ask');
  expect(api.unregisterPushToken).toHaveBeenCalledWith(TOKEN);
  expect(stored).toBeNull();
  Notifications.getPermissionsAsync.mockResolvedValue(undecided);
  expect(await enablePush(api)).toBe('denied');
  expect(steps).not.toContain('ask');
  expect(api.registerPushToken).not.toHaveBeenCalled();
});

test('a changed token replaces the old one on the server', async () => {
  stored = 'ExponentPushToken[old]';
  const devicePushToken = { type: 'android', data: 'fcm' };
  expect(await enablePush(api, { devicePushToken })).toBe('enabled');
  expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({ devicePushToken });
  expect(api.registerPushToken).toHaveBeenCalledWith(TOKEN, 'android');
  expect(api.unregisterPushToken).toHaveBeenCalledWith('ExponentPushToken[old]');
  api.unregisterPushToken.mockClear();
  await enablePush(api);
  expect(api.unregisterPushToken).not.toHaveBeenCalled();
});

test('says why registration is not possible', async () => {
  Notifications.getExpoPushTokenAsync.mockRejectedValueOnce(Object.assign(new Error('No "projectId" found.'), { code: 'ERR_NOTIFICATIONS_NO_EXPERIENCE_ID' }));
  expect(await enablePush(api)).toBe('unconfigured');
  api.registerPushToken.mockRejectedValueOnce(new Error('offline'));
  expect(await enablePush(api)).toBe('failed');
  expect(stored).toBeNull();
  isRunningInExpoGo.mockReturnValue(true);
  expect(await enablePush(api)).toBe('unsupported');
  Platform.OS = 'web';
  isRunningInExpoGo.mockReturnValue(false);
  expect(await enablePush(api)).toBe('unsupported');
});

test('signing out unregisters the phone, even when a registration is still running', async () => {
  let finish;
  api.registerPushToken.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const registering = enablePush(api);
  const signingOut = disablePush(api);
  await new Promise((resolve) => { setImmediate(resolve); });
  expect(api.unregisterPushToken).not.toHaveBeenCalled();
  finish();
  await Promise.all([registering, signingOut]);
  expect(api.unregisterPushToken).toHaveBeenCalledWith(TOKEN);
  expect(stored).toBeNull();
});

test('a phone that signs out offline gives up its token, and one without a session does not register', async () => {
  stored = TOKEN;
  api.unregisterPushToken.mockRejectedValue(new Error('offline'));
  await disablePush(api);
  expect(Notifications.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
  api.getAuthToken.mockReturnValue(null);
  expect(await enablePush(api)).toBe('failed');
  expect(api.registerPushToken).not.toHaveBeenCalled();
});
