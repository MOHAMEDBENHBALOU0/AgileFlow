import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const toOption = (option) => (typeof option === 'object' ? option : { value: option, label: String(option) });

// Single-choice chips. `scroll` keeps long filter rows on one line.
export default function Chips({ label, options, value, onChange, scroll = false, disabled = false, style, contentInset = 0 }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const chips = options.map(toOption).map((option) => {
    const selected = option.value === value;
    return (
      <PressableScale
        key={String(option.value)}
        accessibilityRole="radio"
        accessibilityLabel={option.accessibilityLabel || option.label}
        accessibilityState={{ checked: selected }}
        disabled={disabled}
        hitSlop={{ top: 4, bottom: 4 }}
        onPress={() => onChange(option.value)}
        style={[styles.chip, selected && styles.selected]}
      >
        {option.icon ? <AppIcon name={option.icon} size={14} color={selected ? colors.indigo : colors.textMuted} /> : null}
        <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
      </PressableScale>
    );
  });

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={style}>
      {label ? <Text style={[styles.label, { marginHorizontal: contentInset }]}>{label}</Text> : null}
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.row, { paddingHorizontal: contentInset }]}>{chips}</ScrollView>
      ) : <View style={[styles.row, styles.wrap]}>{chips}</View>}
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  label: { ...typography.label, marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8 },
  wrap: { flexWrap: 'wrap', marginBottom: spacing.md },
  chip: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, paddingHorizontal: 14 },
  selected: { borderColor: colors.accent, backgroundColor: colors.indigoSoft },
  text: { color: colors.textMuted, fontSize: 13, fontWeight: '500' },
  selectedText: { color: colors.text, fontWeight: '600' },
}));
