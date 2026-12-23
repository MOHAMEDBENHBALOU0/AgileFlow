import React from 'react';
import { Pressable, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const icons = { danger: 'alert-circle', success: 'check-circle', warning: 'alert-circle', indigo: 'info' };

// Inline message for form errors, confirmations and hints.
export default function Notice({ tone = 'danger', message, actionLabel, onAction, style }) {
  const { tones } = useTheme();
  const styles = useStyles();
  if (!message) return null;
  const palette = tones[tone] || tones.indigo;
  return (
    <View accessibilityRole={tone === 'danger' ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.notice, { backgroundColor: palette.bg }, style]}>
      <AppIcon name={icons[tone] || 'info'} size={18} color={palette.fg} />
      <Text style={styles.text}>{message}</Text>
      {onAction ? <Pressable hitSlop={12} accessibilityRole="button" onPress={onAction}><Text style={[styles.action, { color: palette.fg }]}>{actionLabel}</Text></Pressable> : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radii.md, borderCurve: 'continuous', paddingHorizontal: 14, paddingVertical: 12, marginBottom: spacing.md },
  text: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 },
  action: { fontSize: 13, fontWeight: '600' },
}));
