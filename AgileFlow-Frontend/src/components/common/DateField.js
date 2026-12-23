import React, { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { formatDateInput, parseDateInput } from '../../utils/projectProgress';
import { formatCalendarDate } from '../../utils/formatters';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function DateField({ label, required = false, value, onChange, placeholder = 'Select date', optional = false, error }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [visible, setVisible] = useState(false);

  const handleChange = (event, date) => {
    setVisible(false);
    if (event?.type !== 'dismissed' && date) onChange(formatDateInput(date));
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text> : null}
      <View>
        <PressableScale
          scaleTo={0.99}
          style={[styles.input, visible && styles.active, error && styles.invalid]}
          onPress={() => setVisible(true)}
          accessibilityRole="button"
          accessibilityLabel={`${label || placeholder}${value ? `, ${formatCalendarDate(value)}` : ''}`}
        >
          <AppIcon name="calendar" size={18} color={colors.indigo} />
          <Text style={[styles.value, !value && styles.placeholder]}>{value ? formatCalendarDate(value) : placeholder}</Text>
        </PressableScale>
        {optional && value ? (
          <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear date" style={styles.clear} onPress={() => onChange('')}>
            <AppIcon name="x-circle" size={18} color={colors.placeholder} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
      {visible ? <DateTimePicker value={parseDateInput(value)} mode="date" display={Platform.OS === 'android' ? 'calendar' : 'default'} onChange={handleChange} /> : null}
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  wrapper: { marginBottom: spacing.md },
  label: { ...typography.label, marginBottom: 7 },
  required: { color: colors.indigo },
  input: { minHeight: 50, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceMuted, borderRadius: radii.md, borderCurve: 'continuous', paddingLeft: 14, paddingRight: 42, flexDirection: 'row', alignItems: 'center', gap: 10 },
  invalid: { borderColor: colors.danger },
  error: { ...typography.caption, color: colors.danger, marginTop: 6 },
  active: { borderColor: colors.indigo },
  value: { color: colors.text, fontSize: 15, flex: 1 },
  placeholder: { color: colors.placeholder },
  clear: { position: 'absolute', right: 13, top: 0, bottom: 0, justifyContent: 'center' },
}));
