import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

const statusStyles = {
  Active: { backgroundColor: '#DCFCE7', color: '#15803D' },
  Completed: { backgroundColor: '#DBEAFE', color: '#1D4ED8' },
  'On Hold': { backgroundColor: '#FEF3C7', color: '#B45309' },
};

export default function StatusBadge({ status }) {
  const colors = statusStyles[status] || statusStyles.Active;
  return (
    <View style={[styles.badge, { backgroundColor: colors.backgroundColor }]}>
      <Text style={[styles.text, { color: colors.color }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' },
  text: { fontSize: 12, fontWeight: '700' },
});
