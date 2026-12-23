import React from 'react';
import { Animated, Pressable } from 'react-native';
import usePressAnimation from '../../hooks/usePressAnimation';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function PressableScale({ children, style, scaleTo, disabled, accessibilityRole = 'button', accessibilityState, ...props }) {
  const { onPressIn, onPressOut, animatedStyle } = usePressAnimation({ scaleTo });
  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled: Boolean(disabled), ...accessibilityState }}
      disabled={disabled}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[style, animatedStyle]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}
