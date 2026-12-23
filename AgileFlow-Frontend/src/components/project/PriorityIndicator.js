import React from 'react';
import { Text, View } from 'react-native';
import AppIcon from '../common/AppIcon';
import { createStyles, useTheme } from '../../context/ThemeContext';

const priorityColors = { Low: 'success', Medium: 'warning', High: 'danger' };

export default function PriorityIndicator({ priority, compact = false }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={`${priority} priority`} style={styles.container}>
      <AppIcon name="flag" size={13} color={colors[priorityColors[priority] || 'textMuted']} />
      <Text style={styles.text}>{compact ? priority : `${priority} priority`}</Text>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  text: { color: colors.navySoft, fontSize: 12, fontWeight: '500' },
}));
