import React from 'react';
import { Text, View } from 'react-native';
import IconButton from './IconButton';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function ScreenHeader({ navigation, title, subtitle, eyebrow, action, onAction, showBack = true, style }) {
  const { typography } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.header, style]}>
      {showBack ? <IconButton icon="arrow-left" label="Go back" onPress={() => navigation.goBack()} /> : null}
      <View style={styles.copy}>
        {eyebrow ? <Text style={styles.eyebrow} numberOfLines={1}>{eyebrow.toUpperCase()}</Text> : null}
        <Text accessibilityRole="header" style={typography.title} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {action ? <IconButton icon={action.icon} label={action.label} variant="accent" onPress={onAction || action.onPress} /> : null}
    </View>
  );
}

const useStyles = createStyles(({ typography }) => ({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: spacing.lg },
  copy: { flex: 1 },
  eyebrow: { ...typography.eyebrow, marginBottom: 2 },
  subtitle: { ...typography.muted, marginTop: 2 },
}));
