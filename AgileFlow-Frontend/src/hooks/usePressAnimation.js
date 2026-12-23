import { useCallback, useMemo, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { motion } from '../theme';
import useReducedMotion from './useReducedMotion';

// Native-driven scale and opacity feedback shared by every pressable surface.
export default function usePressAnimation({ scaleTo = motion.pressScale } = {}) {
  const pressed = useRef(new Animated.Value(0)).current;
  const reducedMotion = useReducedMotion();

  const animate = useCallback((toValue) => {
    Animated.timing(pressed, {
      toValue,
      duration: motion.fast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [pressed]);

  const onPressIn = useCallback(() => animate(1), [animate]);
  const onPressOut = useCallback(() => animate(0), [animate]);

  const animatedStyle = useMemo(() => ({
    opacity: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, motion.pressOpacity] }),
    transform: [{ scale: pressed.interpolate({ inputRange: [0, 1], outputRange: [1, reducedMotion ? 1 : scaleTo] }) }],
  }), [pressed, reducedMotion, scaleTo]);

  return { onPressIn, onPressOut, animatedStyle };
}
