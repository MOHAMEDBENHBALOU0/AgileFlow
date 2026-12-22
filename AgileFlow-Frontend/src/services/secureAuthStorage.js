import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'agileflow.auth.token';
const USER_KEY = 'agileflow.auth.user';

export async function saveAuthSession(token, user) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
}

export async function readAuthSession() {
  const [token, userJson] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(USER_KEY),
  ]);

  if (!token || !userJson) return null;

  try {
    return { token, user: JSON.parse(userJson) };
  } catch {
    await clearAuthSession();
    return null;
  }
}

export async function clearAuthSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}
