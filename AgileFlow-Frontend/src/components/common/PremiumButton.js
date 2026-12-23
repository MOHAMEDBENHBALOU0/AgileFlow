import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from './AppIcon';
import usePressAnimation from '../../hooks/usePressAnimation';
import useReducedMotion from '../../hooks/useReducedMotion';
import { useTheme } from '../../context/ThemeContext';
import { motion, radii, spacing } from '../../theme';

const sizes = {
  sm: { minHeight: 40, paddingHorizontal: 14, fontSize: 13, icon: 16 },
  md: { minHeight: 50, paddingHorizontal: spacing.lg, fontSize: 15, icon: 18 },
};

const variantsFor = ({ colors, gradients }) => ({
  primary: { fg: colors.onAccent, gradient: gradients.primary, frame: { borderColor: 'transparent' } },
  secondary: { fg: colors.indigo, frame: { backgroundColor: colors.indigoSoft, borderColor: colors.borderStrong } },
  outline: { fg: colors.text, frame: { borderColor: colors.borderStrong } },
  ghost: { fg: colors.navySoft, frame: { borderColor: 'transparent' } },
  destructive: { fg: colors.danger, frame: { backgroundColor: colors.dangerSoft, borderColor: 'transparent' } },
  success: { fg: colors.onAccent, frame: { backgroundColor: colors.successFill, borderColor: 'transparent' } },
  error: { fg: colors.onAccent, frame: { backgroundColor: colors.dangerFill, borderColor: 'transparent' } },
});

/**
 * The one button of the app.
 * variant: primary | secondary | outline | ghost | destructive
 * feedback: 'success' | 'error' temporarily replaces the look (see useActionFeedback).
 */
export default function PremiumButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel,
  disabled = false,
  icon,
  feedback,
  feedbackLabel,
  style,
  accessibilityLabel,
}) {
  const { onPressIn, onPressOut, animatedStyle } = usePressAnimation();
  const reducedMotion = useReducedMotion();
  const shake = useRef(new Animated.Value(0)).current;
  const inactive = disabled || loading;
  const activeFeedback = loading ? null : feedback;
  const variants = variantsFor(useTheme());
  const palette = variants[activeFeedback] || variants[variant] || variants.primary;
  const metrics = sizes[size] || sizes.md;
  const shownIcon = activeFeedback === 'success' ? 'check' : activeFeedback === 'error' ? 'alert-circle' : icon;
  const shownLabel = loading ? loadingLabel || label : (activeFeedback && feedbackLabel) || label;

  useEffect(() => {
    if (activeFeedback !== 'error' || reducedMotion) return;
    shake.setValue(0);
    Animated.sequence([-5, 5, -3, 0].map((toValue) => (
      Animated.timing(shake, { toValue, duration: motion.fast / 2, useNativeDriver: true })
    ))).start();
  }, [activeFeedback, reducedMotion, shake]);

  return (
    <Animated.View style={[{ transform: [{ translateX: shake }] }, disabled && !loading && styles.disabled, style]}>
      <Animated.View style={animatedStyle}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel || shownLabel}
          accessibilityState={{ disabled: inactive, busy: loading }}
          disabled={inactive}
          hitSlop={size === 'sm' ? 4 : 0}
          onPress={onPress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={[styles.base, { minHeight: metrics.minHeight, paddingHorizontal: metrics.paddingHorizontal }, palette.frame]}
        >
          {palette.gradient ? (
            <LinearGradient colors={palette.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          ) : null}
          <View style={styles.row}>
            {loading ? <ActivityIndicator size="small" color={palette.fg} /> : shownIcon ? <AppIcon name={shownIcon} size={metrics.icon} color={palette.fg} /> : null}
            {shownLabel ? <Text numberOfLines={1} style={[styles.text, { color: palette.fg, fontSize: metrics.fontSize }]}>{shownLabel}</Text> : null}
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.md, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: spacing.xs },
  text: { fontWeight: '600', flexShrink: 1 },
  disabled: { opacity: 0.45 },
});
