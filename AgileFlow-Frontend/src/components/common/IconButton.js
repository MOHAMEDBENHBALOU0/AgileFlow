import React from 'react';
import { StyleSheet } from 'react-native';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';
import { useTheme } from '../../context/ThemeContext';
import { layout, radii } from '../../theme';

const variantsFor = ({ colors }) => ({
  surface: { fg: colors.text, frame: { backgroundColor: colors.surface, borderColor: colors.border } },
  accent: { fg: colors.indigo, frame: { backgroundColor: colors.indigoSoft, borderColor: colors.borderStrong } },
  plain: { fg: colors.textMuted, frame: { borderColor: 'transparent' } },
  danger: { fg: colors.danger, frame: { borderColor: 'transparent' } },
});

export default function IconButton({ icon, label, variant = 'surface', size = 19, style, children, ...props }) {
  const variants = variantsFor(useTheme());
  const palette = variants[variant] || variants.surface;
  return (
    <PressableScale accessibilityLabel={label} scaleTo={0.92} style={[styles.button, palette.frame, props.disabled && styles.disabled, style]} {...props}>
      <AppIcon name={icon} size={size} color={palette.fg} />
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: layout.touchTarget, height: layout.touchTarget, borderRadius: radii.md, borderCurve: 'continuous', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
