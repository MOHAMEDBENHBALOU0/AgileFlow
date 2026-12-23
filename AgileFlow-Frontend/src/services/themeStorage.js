import * as SecureStore from 'expo-secure-store';

const THEME_KEY = 'agileflow.theme';

// Read synchronously, so the first frame already has the right theme.
export function readThemePreference() {
  try { return SecureStore.getItem(THEME_KEY); } catch { return null; }
}

export async function saveThemePreference(preference) {
  try { await SecureStore.setItemAsync(THEME_KEY, preference); } catch { /* the choice still applies until the app closes */ }
}
