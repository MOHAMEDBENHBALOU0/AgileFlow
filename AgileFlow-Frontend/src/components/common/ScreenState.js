import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import PremiumButton from './PremiumButton';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const defaults = { error: 'alert-circle', empty: 'inbox', locked: 'lock', success: 'check-circle' };

export default function ScreenState({ type = 'empty', icon, title, message, onRetry, actionLabel, onAction, actionIcon, actionVariant, style, children }) {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const tone = tones[type === 'error' ? 'danger' : type === 'success' ? 'success' : 'indigo'];
  return (
    <View style={[styles.container, style]}>
      <View style={[styles.icon, { backgroundColor: tone.bg }]}>
        {type === 'loading' ? <ActivityIndicator color={colors.indigo} /> : <AppIcon name={icon || defaults[type] || defaults.empty} size={25} color={tone.fg} />}
      </View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {onRetry ? <PremiumButton label="Try again" icon="refresh-cw" variant="secondary" size="sm" style={styles.action} onPress={onRetry} /> : null}
      {onAction ? <PremiumButton label={actionLabel} icon={actionIcon} variant={actionVariant} size="sm" style={styles.action} onPress={onAction} /> : null}
      {children}
    </View>
  );
}

const useStyles = createStyles(({ typography }) => ({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, minHeight: 200 },
  icon: { width: 56, height: 56, borderRadius: radii.lg, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  title: { ...typography.section, textAlign: 'center' },
  message: { ...typography.muted, textAlign: 'center', marginTop: spacing.xs, maxWidth: 300 },
  action: { marginTop: spacing.md },
}));
