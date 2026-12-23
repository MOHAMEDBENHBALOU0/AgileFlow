import React from 'react';
import { View } from 'react-native';
import PressableScale from './PressableScale';
import { createStyles } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function PremiumCard({ children, style, onPress, ...props }) {
  const styles = useStyles();
  if (onPress) {
    return <PressableScale scaleTo={0.985} onPress={onPress} style={[styles.card, style]} {...props}>{children}</PressableScale>;
  }
  return <View style={[styles.card, style]} {...props}>{children}</View>;
}

const useStyles = createStyles(({ colors, shadows }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    ...shadows.card,
  },
}));
