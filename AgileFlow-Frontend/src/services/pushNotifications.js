import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'agileflow.push.token';
const BRAND_BLUE = '#0866E8';
const SIGN_OUT_TIMEOUT = 3000;

// Android removed remote notifications from Expo Go, so there they need a build of the app itself.
export function isPushSupported() {
  return Platform.OS === 'ios' || (Platform.OS === 'android' && !isRunningInExpoGo());
}

// iOS can also allow notifications quietly or for a limited time, which its main status does not show.
function allows(permission) {
  const { AUTHORIZED, PROVISIONAL, EPHEMERAL } = Notifications.IosAuthorizationStatus;
  return permission.status === 'granted' || [AUTHORIZED, PROVISIONAL, EPHEMERAL].includes(permission.ios?.status);
}

export async function isPushAllowed() {
  return allows(await Notifications.getPermissionsAsync());
}

// Android 13 only shows its permission prompt once a channel exists. The backend sends to these IDs.
async function createChannels() {
  if (Platform.OS !== 'android') return;
  const look = { importance: Notifications.AndroidImportance.HIGH, lightColor: BRAND_BLUE };
  await Notifications.setNotificationChannelAsync('default', { ...look, name: 'Tasks and workspaces' });
  await Notifications.setNotificationChannelAsync('messages', { ...look, name: 'Chat messages' });
}

// Registering and signing out must not overlap, or a phone could stay registered after sign-out.
let queue = Promise.resolve();
function inTurn(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

async function forgetToken(api) {
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!token) return;
  await api.unregisterPushToken(token);
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

async function register(api, { ask, devicePushToken }) {
  await createChannels();
  let permission = await Notifications.getPermissionsAsync();
  if (!allows(permission) && ask && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!allows(permission)) {
    await forgetToken(api).catch(() => {}); // Nothing can be shown, so the backend can stop sending.
    return 'denied';
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync(devicePushToken ? { devicePushToken } : {});
  if (!(await api.getAuthToken())) return 'failed'; // Signed out in the meantime.
  const previous = await SecureStore.getItemAsync(TOKEN_KEY);
  await api.registerPushToken(token, Platform.OS);
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  if (previous && previous !== token) await api.unregisterPushToken(previous).catch(() => {});
  return 'enabled';
}

// Resolves to enabled, denied, unsupported, unconfigured (no Expo project ID in app.json) or failed.
export function enablePush(api, { ask = false, devicePushToken } = {}) {
  if (!isPushSupported()) return Promise.resolve('unsupported');
  return inTurn(() => register(api, { ask, devicePushToken })).catch((error) => {
    if (__DEV__) console.log('[AgileFlow] push registration failed', { code: error?.code, reason: error?.message });
    return error?.code === 'ERR_NOTIFICATIONS_NO_EXPERIENCE_ID' ? 'unconfigured' : 'failed';
  });
}

const withTimeout = (work) => {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Timed out')), SIGN_OUT_TIMEOUT); });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
};

// Called before the session ends, while the backend still accepts the request.
export async function disablePush(api) {
  if (!isPushSupported()) return;
  try {
    await withTimeout(inTurn(() => forgetToken(api)));
  } catch {
    // The backend could not be told, so this phone gives up its own registration with Google or Apple.
    await withTimeout(Notifications.unregisterForNotificationsAsync()).catch(() => {});
  }
}
