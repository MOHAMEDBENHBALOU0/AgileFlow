import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors as themeColors } from '../../theme';

const colors = {
  'To Do': [themeColors.surfaceMuted, themeColors.navySoft],
  'In Progress': [themeColors.indigoSoft, themeColors.indigo],
  'In Review': [themeColors.warningSoft, themeColors.warning],
  Done: [themeColors.successSoft, themeColors.success],
};

export default function TaskStatusBadge({ status }) {
  const [backgroundColor, color] = colors[status] || colors['To Do'];
  return <View style={[styles.badge, { backgroundColor }]}><Text style={[styles.text, { color }]}>{status}</Text></View>;
}

const styles = StyleSheet.create({ badge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 }, text: { fontSize: 11, fontWeight: '700' } });
