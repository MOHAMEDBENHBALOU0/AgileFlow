import React from 'react';
import { Text, View } from 'react-native';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const options = [
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'system', label: 'System', icon: 'smartphone' },
];

export default function ThemeSelector({ style }) {
  const { colors, preference, setPreference } = useTheme();
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={[styles.row, style]}>
      {options.map((option) => {
        const selected = option.value === preference;
        return (
          <PressableScale key={option.value} accessibilityRole="radio" accessibilityLabel={`${option.label} theme`} accessibilityState={{ checked: selected }} style={[styles.option, selected && styles.selected]} onPress={() => setPreference(option.value)}>
            <AppIcon name={option.icon} size={22} color={selected ? colors.indigo : colors.textMuted} />
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  row: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radii.md, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
  selected: { borderColor: colors.accent, backgroundColor: colors.indigoSoft },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '500' },
  labelSelected: { color: colors.text, fontWeight: '600' },
}));
