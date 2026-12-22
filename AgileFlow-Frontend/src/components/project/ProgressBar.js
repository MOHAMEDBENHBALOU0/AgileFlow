import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '../../theme';

export default function ProgressBar({ progress = 0 }) {
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.label}>Progress</Text>
        <Text style={styles.value}>{progress}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  label: { color: colors.navySoft, fontSize: 13, fontWeight: '700' },
  value: { color: colors.indigo, fontSize: 13, fontWeight: '800' },
  track: { height: 9, backgroundColor: colors.border, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.indigo, borderRadius: radii.pill },
});
