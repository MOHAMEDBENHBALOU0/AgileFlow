import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

const statusStyles = {
  Active: { backgroundColor: colors.successSoft, color: colors.success },
  Completed: { backgroundColor: colors.indigoSoft, color: colors.indigo },
  'On Hold': { backgroundColor: colors.warningSoft, color: colors.warning },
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
