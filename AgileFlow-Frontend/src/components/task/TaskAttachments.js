import React, { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function TaskAttachments({ attachments, onAddAttachment, canAdd }) {
  const [error, setError] = useState('');
  const pickAttachment = async () => {
    setError('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset) return;
      onAddAttachment({ name: asset.name, type: asset.mimeType || 'Unknown type', uri: asset.uri });
    } catch {
      setError('The file picker could not be opened.');
    }
  };
  return (
    <View style={styles.section}>
      <View style={styles.header}><Text style={styles.title}>Attachments</Text>{canAdd ? <TouchableOpacity onPress={pickAttachment}><Text style={styles.add}>+ Add</Text></TouchableOpacity> : null}</View>
      {attachments.length ? attachments.map((attachment) => <View key={attachment.id} style={styles.file}><Text style={styles.fileName}>{attachment.name}</Text><Text style={styles.fileType}>{attachment.type}</Text></View>) : <Text style={styles.muted}>No attachments yet.</Text>}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Text style={styles.note}>Files remain local until backend upload is implemented.</Text>
    </View>
  );
}

const styles = StyleSheet.create({ section: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, marginTop: 14 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, title: { color: '#111827', fontSize: 17, fontWeight: '700', marginBottom: 12 }, add: { color: '#2563EB', fontSize: 13, fontWeight: '700' }, file: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 11, marginBottom: 8 }, fileName: { color: '#374151', fontWeight: '600', fontSize: 13 }, fileType: { color: '#9CA3AF', fontSize: 11, marginTop: 4 }, muted: { color: '#9CA3AF', fontSize: 13 }, note: { color: '#9CA3AF', fontSize: 11, marginTop: 12 }, error: { color: '#B91C1C', fontSize: 12, marginTop: 8 },
});
