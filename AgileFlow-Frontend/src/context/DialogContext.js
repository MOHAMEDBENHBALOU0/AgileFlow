import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '../components/common/AppIcon';
import PremiumButton from '../components/common/PremiumButton';
import PressableScale from '../components/common/PressableScale';
import TextField from '../components/common/TextField';
import useReducedMotion from '../hooks/useReducedMotion';
import { createStyles, useTheme } from './ThemeContext';
import { layout, motion, radii, spacing } from '../theme';

const DialogContext = createContext(null);
const TOAST_DURATION = 3200;
const toastIcons = { success: 'check-circle', danger: 'alert-circle', indigo: 'info' };

/**
 * App-wide dialogs in the AgileFlow style.
 * confirm(options) resolves to true or false (with requiredText, only after that text is typed), choose(options) to the picked value or null,
 * and toast(message, tone) shows a short message at the top.
 */
export function DialogProvider({ children }) {
  const { tones, typography } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [dialog, setDialog] = useState(null);
  const [typedText, setTypedText] = useState('');
  const [toastItem, setToastItem] = useState(null);
  const resolver = useRef(null);
  const toastTimer = useRef(null);
  const entrance = useRef(new Animated.Value(0)).current;
  const toastEntrance = useRef(new Animated.Value(0)).current;

  const open = useCallback((next) => new Promise((resolve) => {
    resolver.current?.(null);
    resolver.current = resolve;
    entrance.stopAnimation();
    entrance.setValue(0);
    setTypedText('');
    setDialog(next);
  }), [entrance]);

  const close = useCallback((result) => {
    const resolve = resolver.current;
    resolver.current = null;
    setDialog(null);
    resolve?.(result);
  }, []);

  const confirm = useCallback(async (options) => Boolean(await open({ ...options, kind: 'confirm' })), [open]);
  const choose = useCallback((options) => open({ ...options, kind: 'choose' }), [open]);

  const hideToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    Animated.timing(toastEntrance, { toValue: 0, duration: motion.fast, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setToastItem(null);
    });
  }, [toastEntrance]);

  const toast = useCallback((message, tone = 'success') => {
    if (!message) return;
    clearTimeout(toastTimer.current);
    setToastItem({ message, tone });
    AccessibilityInfo.announceForAccessibility?.(message);
    Animated.timing(toastEntrance, { toValue: 1, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    toastTimer.current = setTimeout(hideToast, TOAST_DURATION);
  }, [hideToast, toastEntrance]);

  useEffect(() => {
    if (!dialog) return;
    Animated.timing(entrance, { toValue: 1, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [dialog, entrance]);

  useEffect(() => () => { clearTimeout(toastTimer.current); resolver.current?.(null); }, []);

  const value = useMemo(() => ({ confirm, choose, toast }), [confirm, choose, toast]);
  const isSheet = dialog?.kind === 'choose';
  const dismiss = () => close(null);
  const offset = (distance) => (reducedMotion ? 0 : distance);

  return (
    <DialogContext.Provider value={value}>
      {children}
      {toastItem ? (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.toastLayer, {
            top: insets.top + 8,
            opacity: toastEntrance,
            transform: [{ translateY: toastEntrance.interpolate({ inputRange: [0, 1], outputRange: [offset(-16), 0] }) }],
          }]}
        >
          <Pressable accessibilityRole="alert" onPress={hideToast} style={styles.toast}>
            <AppIcon name={toastIcons[toastItem.tone] || 'info'} size={20} color={(tones[toastItem.tone] || tones.indigo).fg} />
            <Text style={styles.toastText}>{toastItem.message}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
      <Modal visible={Boolean(dialog)} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={dismiss}>
        <KeyboardAvoidingView behavior="padding" style={[styles.modal, isSheet ? styles.modalSheet : styles.modalCenter]}>
          <Pressable accessibilityLabel="Close dialog" style={[StyleSheet.absoluteFill, styles.scrim]} onPress={dismiss} />
          {dialog ? (
            <Animated.View
              accessibilityViewIsModal
              style={[
                isSheet ? [styles.sheet, { paddingBottom: insets.bottom + spacing.md }] : styles.dialog,
                { transform: [isSheet
                  ? { translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [offset(48), 0] }) }
                  : { scale: entrance.interpolate({ inputRange: [0, 1], outputRange: [reducedMotion ? 1 : 0.96, 1] }) }] },
              ]}
            >
              {isSheet ? <View style={styles.handle} /> : null}
              <Text accessibilityRole="header" style={typography.section}>{dialog.title}</Text>
              {dialog.message ? <Text style={styles.message}>{dialog.message}</Text> : null}
              {isSheet ? (
                <View style={styles.options}>
                  {dialog.options.map((option) => (
                    <PressableScale key={String(option.value)} scaleTo={0.985} accessibilityLabel={option.label} style={styles.option} onPress={() => close(option.value)}>
                      {option.icon ? <AppIcon name={option.icon} size={19} color={(tones[option.tone] || tones.indigo).fg} /> : null}
                      <Text style={[styles.optionText, option.tone === 'danger' && styles.optionDanger]}>{option.label}</Text>
                    </PressableScale>
                  ))}
                  <PremiumButton label="Cancel" variant="ghost" onPress={dismiss} />
                </View>
              ) : (
                <>
                {dialog.requiredText ? (
                  <TextField label={`Type "${dialog.requiredText}" to confirm`} value={typedText} onChangeText={setTypedText} autoCapitalize="none" autoCorrect={false} style={styles.required} />
                ) : null}
                <View style={styles.actions}>
                  <PremiumButton label={dialog.cancelLabel || 'Cancel'} variant="outline" style={styles.action} onPress={dismiss} />
                  <PremiumButton label={dialog.confirmLabel || 'Confirm'} variant={dialog.destructive ? 'destructive' : 'primary'} disabled={Boolean(dialog.requiredText) && typedText.trim() !== dialog.requiredText.trim()} style={styles.action} onPress={() => close(true)} />
                </View>
                </>
              )}
            </Animated.View>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const context = useContext(DialogContext);
  if (!context) throw new Error('useDialog must be used inside a DialogProvider');
  return context;
}

const useStyles = createStyles(({ colors, shadows, typography }) => ({
  modal: { flex: 1 },
  modalCenter: { alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modalSheet: { justifyContent: 'flex-end', alignItems: 'center' },
  scrim: { backgroundColor: colors.scrim, opacity: 0.72 },
  dialog: { width: '100%', maxWidth: 400, backgroundColor: colors.surface, borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, padding: spacing.lg, ...shadows.overlay },
  sheet: { width: '100%', maxWidth: layout.maxWidth, backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderBottomWidth: 0, borderColor: colors.borderStrong, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, ...shadows.overlay },
  handle: { alignSelf: 'center', width: 38, height: 4, borderRadius: radii.pill, backgroundColor: colors.borderStrong, marginBottom: spacing.md },
  message: { ...typography.muted, fontSize: 14, lineHeight: 21, marginTop: spacing.xs },
  required: { marginTop: spacing.md, marginBottom: 0 },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.lg },
  action: { flex: 1 },
  options: { gap: 8, marginTop: spacing.md },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md },
  optionText: { ...typography.strong, flex: 1 },
  optionDanger: { color: colors.danger },
  toastLayer: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center', zIndex: 100, elevation: 100 },
  toast: { maxWidth: 480, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surfaceRaised, borderRadius: radii.md, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: spacing.md, paddingVertical: 13, ...shadows.overlay },
  toastText: { ...typography.body, flexShrink: 1, fontWeight: '500' },
}));
