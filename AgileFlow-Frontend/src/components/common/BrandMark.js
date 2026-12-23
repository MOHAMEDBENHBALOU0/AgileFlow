import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from './AppIcon';
import { useTheme } from '../../context/ThemeContext';

export default function BrandMark({ size = 56, style }) {
  const { colors, gradients } = useTheme();
  return (
    <LinearGradient colors={gradients.primary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.mark, { width: size, height: size, borderRadius: Math.round(size * 0.3) }, style]}>
      <AppIcon name="zap" size={Math.round(size * 0.5)} color={colors.onAccent} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({ mark: { alignItems: 'center', justifyContent: 'center' } });
