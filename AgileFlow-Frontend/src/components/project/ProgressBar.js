import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
  label: { color: '#374151', fontSize: 14, fontWeight: '600' },
  value: { color: '#2563EB', fontSize: 14, fontWeight: '700' },
  track: { height: 9, backgroundColor: '#E5E7EB', borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#2563EB', borderRadius: 5 },
});
