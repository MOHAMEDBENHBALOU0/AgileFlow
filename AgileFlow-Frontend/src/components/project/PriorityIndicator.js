import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

const priorityColors = { Low: colors.success, Medium: colors.warning, High: colors.danger };

export default function PriorityIndicator({ priority }) {
  return (
    <View style={styles.container}>
      <View style={[styles.dot, { backgroundColor: priorityColors[priority] || '#6B7280' }]} />
      <Text style={styles.text}>{priority} priority</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  text: { color: colors.navySoft, fontSize: 13, fontWeight: '700' },
});
