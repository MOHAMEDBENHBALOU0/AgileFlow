import React from 'react';
import { Text, View } from 'react-native';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { Legend } from './BurndownChart';

const HEIGHT = 120;

export default function VelocityChart({ sprints }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const max = Math.max(1, ...sprints.map((sprint) => Math.max(sprint.planned, sprint.completed)));
  const height = (value) => Math.max(2, (value / max) * HEIGHT);
  return (
    <View>
      <View style={styles.chart}>
        {sprints.map((sprint) => (
          <View key={sprint.id} accessible accessibilityLabel={`${sprint.name}: ${sprint.completed} of ${sprint.planned} planned tasks done`} style={styles.group}>
            <Text style={typography.label}>{sprint.completed}/{sprint.planned}</Text>
            <View style={styles.bars}>
              <View style={[styles.bar, { height: height(sprint.planned), backgroundColor: colors.borderStrong }]} />
              <View style={[styles.bar, { height: height(sprint.completed), backgroundColor: colors.indigo }]} />
            </View>
            <Text style={styles.name} numberOfLines={1}>{sprint.name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.legend}>
        <Legend color={colors.indigo} label="Done" />
        <Legend color={colors.borderStrong} label="Planned" />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ typography }) => ({
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  group: { flex: 1, maxWidth: 110, alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, marginTop: 6 },
  bar: { width: 14, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  name: { ...typography.caption, marginTop: 6, maxWidth: '100%' },
  legend: { flexDirection: 'row', gap: 18, marginTop: 14 },
}));
