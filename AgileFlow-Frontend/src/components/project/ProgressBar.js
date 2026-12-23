import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { motion, radii } from '../../theme';

export default function ProgressBar({ progress = 0, label = 'Progress', style }) {
  const { colors, gradients, typography } = useTheme();
  const styles = useStyles();
  const value = Math.min(100, Math.max(0, Math.round(Number(progress) || 0)));
  const [width, setWidth] = useState(0);
  const shown = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!width) return;
    Animated.timing(shown, { toValue: value, duration: motion.slow, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [shown, value, width]);

  // The fill slides in from the left, so its rounded end is never distorted.
  const translateX = shown.interpolate({ inputRange: [0, 100], outputRange: [-(width || 1), 0] });

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: value }} style={style}>
      <View style={styles.row}>
        <Text style={typography.label}>{label}</Text>
        <Text style={[styles.value, value === 100 && styles.complete]}>{value}%</Text>
      </View>
      <View style={styles.track} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width ? (
          <Animated.View style={[styles.fill, { transform: [{ translateX }] }]}>
            <LinearGradient colors={value === 100 ? [colors.success, colors.success] : gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fill} />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  value: { color: colors.indigo, fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  complete: { color: colors.success },
  track: { height: 8, backgroundColor: colors.surfaceRaised, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { width: '100%', height: '100%', borderRadius: radii.pill },
}));
