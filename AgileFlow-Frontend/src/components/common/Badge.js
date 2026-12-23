import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import { useTheme } from '../../context/ThemeContext';
import { radii } from '../../theme';

export default function Badge({ label, tone = 'neutral', icon, style }) {
  const { tones } = useTheme();
  const palette = tones[tone] || tones.neutral;
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      {icon ? <AppIcon name={icon} size={12} color={palette.fg} /> : null}
      <Text numberOfLines={1} style={[styles.text, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderRadius: radii.pill, paddingHorizontal: 9, paddingVertical: 4 },
  text: { fontSize: 11, lineHeight: 15, fontWeight: '600' },
});
