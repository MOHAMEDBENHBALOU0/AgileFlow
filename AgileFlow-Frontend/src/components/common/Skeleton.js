import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import useReducedMotion from '../../hooks/useReducedMotion';
import { createStyles } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

// Placeholder cards that hold the layout while a list loads.
export default function SkeletonList({ count = 3, height = 92 }) {
  const styles = useStyles();
  const pulse = useRef(new Animated.Value(0.55)).current;
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, reducedMotion]);

  return (
    <Animated.View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ opacity: pulse }}>
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.card, { height }]}>
          <View style={styles.tile} />
          <View style={styles.lines}><View style={styles.line} /><View style={[styles.line, styles.lineShort]} /></View>
        </View>
      ))}
    </Animated.View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: spacing.md, marginBottom: 10 },
  tile: { width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.surfaceRaised },
  lines: { flex: 1, gap: 10 },
  line: { height: 11, borderRadius: radii.xs, backgroundColor: colors.surfaceRaised, width: '75%' },
  lineShort: { width: '45%' },
}));
