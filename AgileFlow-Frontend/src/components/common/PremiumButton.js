import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { colors, radii, spacing } from '../../theme';

export default function PremiumButton({ label, onPress, variant = 'primary', loading = false, disabled = false, style }) {
  const secondary = variant === 'secondary';
  const ghost = variant === 'ghost';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.base, secondary && styles.secondary, ghost && styles.ghost, (disabled || loading) && styles.disabled, style]}
    >
      {loading ? <ActivityIndicator color={secondary || ghost ? colors.indigo : '#FFFFFF'} /> : <Text style={[styles.text, secondary && styles.secondaryText, ghost && styles.ghostText]}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radii.md, backgroundColor: colors.indigo, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
  secondary: { backgroundColor: colors.indigoSoft, borderWidth: 1, borderColor: '#D9DCFF' },
  ghost: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  text: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  secondaryText: { color: colors.indigo },
  ghostText: { color: colors.navySoft },
  disabled: { opacity: 0.55 },
});
