import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const colors = {
  'To Do': ['#F3F4F6', '#4B5563'],
  'In Progress': ['#DBEAFE', '#1D4ED8'],
  'In Review': ['#FEF3C7', '#B45309'],
  Done: ['#DCFCE7', '#15803D'],
};

export default function TaskStatusBadge({ status }) {
  const [backgroundColor, color] = colors[status] || colors['To Do'];
  return <View style={[styles.badge, { backgroundColor }]}><Text style={[styles.text, { color }]}>{status}</Text></View>;
}

const styles = StyleSheet.create({ badge: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 }, text: { fontSize: 11, fontWeight: '700' } });
