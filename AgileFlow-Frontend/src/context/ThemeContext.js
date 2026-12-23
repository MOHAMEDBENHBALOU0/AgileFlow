import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Appearance, Easing, StyleSheet, View, useColorScheme } from 'react-native';
import useReducedMotion from '../hooks/useReducedMotion';
import { readThemePreference, saveThemePreference } from '../services/themeStorage';
import { motion, themes } from '../theme';

const PREFERENCES = ['dark', 'light', 'system'];
const DEFAULT_PREFERENCE = 'dark';
const ThemeContext = createContext({ ...themes.dark, preference: DEFAULT_PREFERENCE, setPreference: () => {} });

/** Holds the chosen mode (dark, light or system) and hands the matching theme to the app. */
export function ThemeProvider({ children }) {
  const [preference, setStoredPreference] = useState(() => {
    const saved = readThemePreference();
    return PREFERENCES.includes(saved) ? saved : DEFAULT_PREFERENCE;
  });
  const systemScheme = useColorScheme();
  const mode = preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;
  const theme = themes[mode];
  const reducedMotion = useReducedMotion();
  const [veil, setVeil] = useState(null);
  const veilOpacity = useRef(new Animated.Value(0)).current;
  const shownMode = useRef(mode);

  // Keeps the parts the system draws (keyboard, date picker, share sheet) in the same mode.
  useEffect(() => { Appearance.setColorScheme?.(preference === 'system' ? 'unspecified' : preference); }, [preference]);

  // The new theme applies at once. The old background fades away on top of it, so the
  // whole screen changes together instead of flashing.
  useEffect(() => {
    if (shownMode.current === mode) return undefined;
    const previous = themes[shownMode.current].colors.background;
    shownMode.current = mode;
    if (reducedMotion) return undefined;
    veilOpacity.setValue(1);
    setVeil(previous);
    const fade = Animated.timing(veilOpacity, { toValue: 0, duration: motion.slow, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fade.start(({ finished }) => { if (finished) setVeil(null); });
    return () => fade.stop();
  }, [mode, reducedMotion, veilOpacity]);

  const setPreference = useCallback((next) => {
    if (!PREFERENCES.includes(next)) return;
    setStoredPreference(next);
    saveThemePreference(next);
  }, []);

  const value = useMemo(() => ({ ...theme, preference, setPreference }), [theme, preference, setPreference]);
  return (
    <ThemeContext.Provider value={value}>
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        {children}
        {veil ? <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: veil, opacity: veilOpacity }]} /> : null}
      </View>
    </ThemeContext.Provider>
  );
}

/** The active theme: colors, typography, tones, gradients, shadows, isDark, preference and setPreference. */
export function useTheme() {
  return useContext(ThemeContext);
}

/** Like StyleSheet.create, but for styles that use the theme. Returns a hook; each mode is built once. */
export function createStyles(factory) {
  const sheets = {};
  return function useThemedStyles() {
    const { mode } = useTheme();
    if (!sheets[mode]) sheets[mode] = StyleSheet.create(factory(themes[mode]));
    return sheets[mode];
  };
}

const styles = StyleSheet.create({ root: { flex: 1 } });
