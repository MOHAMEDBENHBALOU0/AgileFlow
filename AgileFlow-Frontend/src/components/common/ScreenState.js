import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import { colors, radii, spacing, typography } from '../../theme';

export default function ScreenState({ type = 'empty', title, message, onRetry }) {
  const icon = type === 'error' ? 'alert-circle' : type === 'loading' ? null : 'inbox';
  return (
    <View style={styles.container}>
      <View style={styles.icon}>{type === 'loading' ? <ActivityIndicator color={colors.indigo} /> : <AppIcon name={icon} size={24} color={type === 'error' ? colors.danger : colors.indigo} />}</View>
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {onRetry ? <Pressable style={styles.retry} onPress={onRetry}><Text style={styles.retryText}>Try again</Text></Pressable> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, minHeight: 180 },
  icon: { width: 52, height: 52, borderRadius: radii.md, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  title: { ...typography.section, textAlign: 'center', fontSize: 16 },
  message: { ...typography.muted, textAlign: 'center', marginTop: spacing.xs, maxWidth: 290 },
  retry: { marginTop: spacing.md, borderRadius: radii.pill, backgroundColor: colors.navy, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  retryText: { color: colors.surface, fontSize: 13, fontWeight: '800' },
});
