import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { formatCalendarDate } from '../../utils/formatters';

const HEIGHT = 170;
const AXIS = 28;

/** Turns values into positioned segments and dots. Null values end the line. */
export function toLine(values, width, height, max) {
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  const dots = values
    .map((value, index) => (value == null ? null : { x: index * step, y: height - (max ? value / max : 0) * height }))
    .filter(Boolean);
  const segments = dots.slice(1).map((dot, index) => {
    const from = dots[index];
    const length = Math.hypot(dot.x - from.x, dot.y - from.y);
    return { length, left: (from.x + dot.x - length) / 2, top: (from.y + dot.y) / 2, angle: Math.atan2(dot.y - from.y, dot.x - from.x) };
  });
  return { dots, segments };
}

function Line({ values, width, max, color, thickness, showEnd, testID }) {
  const { dots, segments } = toLine(values, width, HEIGHT, max);
  const end = dots[dots.length - 1];
  return (
    <>
      {/* Each segment is longer by its thickness, so the rounded ends overlap and leave no gap. */}
      {segments.map((segment, index) => (
        <View key={index} testID={testID} style={{ position: 'absolute', left: segment.left - thickness / 2, top: segment.top - thickness / 2, width: segment.length + thickness, height: thickness, borderRadius: thickness, backgroundColor: color, transform: [{ rotate: `${segment.angle}rad` }] }} />
      ))}
      {showEnd && end ? <View style={{ position: 'absolute', left: end.x - 5, top: end.y - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /> : null}
    </>
  );
}

export default function BurndownChart({ points }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...points.map((point) => Math.max(point.ideal, point.remaining ?? 0)));
  const known = points.filter((point) => point.remaining != null);
  const latest = known[known.length - 1];
  // Compared at the end of the same day, so the first day is not reported as late too early.
  const gap = latest.remaining - latest.ideal;
  const summary = latest.remaining === 0 ? 'All tasks are done.' : `${latest.remaining} ${latest.remaining === 1 ? 'task' : 'tasks'} left, ${gap >= 1 ? 'behind' : gap <= -1 ? 'ahead of' : 'close to'} the ideal pace.`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Burndown chart. ${summary}`}>
      <Text style={styles.summary}>{summary}</Text>
      <View style={styles.chart}>
        <View style={styles.axis}>
          <Text style={typography.caption}>{max}</Text>
          <Text style={typography.caption}>0</Text>
        </View>
        <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {width ? (
            <>
              <Line testID="ideal" values={points.map((point) => point.ideal)} width={width} max={max} color={colors.borderStrong} thickness={2} />
              <Line testID="remaining" values={points.map((point) => point.remaining)} width={width} max={max} color={colors.indigo} thickness={3} showEnd />
            </>
          ) : null}
        </View>
      </View>
      <View style={styles.dates}>
        <Text style={typography.caption}>{formatCalendarDate(points[0].date)}</Text>
        <Text style={typography.caption}>{formatCalendarDate(points[points.length - 1].date)}</Text>
      </View>
      <View style={styles.legend}>
        <Legend color={colors.indigo} label="Tasks left" />
        <Legend color={colors.borderStrong} label="Ideal pace" />
      </View>
    </View>
  );
}

export function Legend({ color, label }) {
  const { typography } = useTheme();
  const styles = useStyles();
  return <View style={styles.legendItem}><View style={[styles.swatch, { backgroundColor: color }]} /><Text style={typography.caption}>{label}</Text></View>;
}

const useStyles = createStyles(({ colors, typography }) => ({
  summary: { ...typography.muted, marginTop: 3, marginBottom: 18 },
  chart: { flexDirection: 'row' },
  axis: { width: AXIS, height: HEIGHT + 16, justifyContent: 'space-between', marginVertical: -8 },
  plot: { flex: 1, height: HEIGHT, borderLeftWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  dates: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: AXIS, marginTop: 10 },
  legend: { flexDirection: 'row', gap: 18, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  swatch: { width: 12, height: 4, borderRadius: 2 },
}));
