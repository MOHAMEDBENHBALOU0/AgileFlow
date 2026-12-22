import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { formatDateInput, parseDateInput } from '../../utils/projectProgress';
import AppIcon from './AppIcon';
import { colors, radii } from '../../theme';

export default function DateField({ value, onChange, placeholder = 'Select date', optional = false }) {
  const [visible, setVisible] = useState(false);

  const handleChange = (event, date) => {
    setVisible(false);
    if (event?.type !== 'dismissed' && date) onChange(formatDateInput(date));
  };

  return (
    <View style={styles.wrapper}>
      <TouchableOpacity style={styles.input} onPress={() => setVisible(true)} accessibilityRole="button" accessibilityLabel={placeholder}>
        <AppIcon name="calendar" size={18} color={colors.indigo} />
        <Text style={value ? styles.value : styles.placeholder}>{value || placeholder}</Text>
      </TouchableOpacity>
      {optional && value ? <TouchableOpacity style={styles.clear} onPress={() => onChange('')}><AppIcon name="x-circle" size={16} color={colors.danger} /></TouchableOpacity> : null}
      {visible ? <DateTimePicker value={parseDateInput(value)} mode="date" display={Platform.OS === 'android' ? 'calendar' : 'default'} onChange={handleChange} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 18, position: 'relative' },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radii.md, paddingHorizontal: 14, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 10 },
  value: { color: colors.text, fontSize: 14, flex: 1 },
  placeholder: { color: colors.textMuted, fontSize: 14, flex: 1 },
  clear: { position: 'absolute', right: 12, top: 17 },
});
