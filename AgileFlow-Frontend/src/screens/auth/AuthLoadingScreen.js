import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import AppIcon from '../../components/common/AppIcon';
import { colors, radii, spacing, typography } from '../../theme';

export default function AuthLoadingScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.logo}><AppIcon name="zap" size={30} color={colors.surface} /></View>
      <Text style={styles.title}>AgileFlow</Text>
      <ActivityIndicator color="#2563EB" style={styles.spinner} />
      <Text style={styles.message}>Restoring your session…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 65, height: 65, borderRadius: radii.lg, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.title, marginTop: spacing.md }, spinner: { marginTop: spacing.xl }, message: { ...typography.muted, marginTop: spacing.sm },
});
