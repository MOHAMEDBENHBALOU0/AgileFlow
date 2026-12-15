import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const priorityColors = { Low: '#16A34A', Medium: '#D97706', High: '#DC2626' };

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
  text: { color: '#4B5563', fontSize: 13, fontWeight: '600' },
});
