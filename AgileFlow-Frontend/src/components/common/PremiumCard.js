import React from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme';

export default function PremiumCard({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({ card: { backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.md, ...shadows.card } });
