import React, { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AppIcon from './AppIcon';
import { colors, radii, shadows } from '../../theme';

export function isLocalImageUri(uri) {
  return typeof uri === 'string' && /^(file|content|ph):\/\//i.test(uri);
}

export default function ImagePickerField({ label, value, onChange, onAssetChange, fallbackLetter = 'A' }) {
  const [error, setError] = useState('');

  const chooseImage = async () => {
    setError('');
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      onChange(result.assets[0].uri);
      onAssetChange?.(result.assets[0]);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {value ? <Image source={{ uri: value }} style={styles.preview} /> : <View style={styles.fallback}><Text style={styles.fallbackText}>{fallbackLetter.slice(0, 1).toUpperCase()}</Text></View>}
        <View style={styles.actions}>
          <TouchableOpacity style={styles.choose} onPress={chooseImage} accessibilityRole="button">
            <AppIcon name={value ? 'refresh-cw' : 'image'} size={16} color={colors.indigo} />
            <Text style={styles.chooseText}>{value ? 'Replace image' : 'Choose image'}</Text>
          </TouchableOpacity>
          {value ? <TouchableOpacity style={styles.removeButton} onPress={() => { setError(''); onChange(''); onAssetChange?.(null); }}><AppIcon name="trash-2" size={14} color={colors.danger} /><Text style={styles.remove}>Remove</Text></TouchableOpacity> : null}
        </View>
      </View>
      <Text style={styles.note}>PNG and JPG images up to 5 MB are stored with the Workspace or Project.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 18 },
  label: { color: colors.navySoft, fontSize: 13, fontWeight: '800', marginBottom: 9 },
  row: { flexDirection: 'row', alignItems: 'center' },
  preview: { width: 72, height: 72, borderRadius: radii.md, backgroundColor: colors.indigoSoft, ...shadows.card },
  fallback: { width: 72, height: 72, borderRadius: radii.md, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  fallbackText: { color: colors.surface, fontSize: 30, fontWeight: '800' },
  actions: { flex: 1, marginLeft: 14 },
  choose: { alignSelf: 'flex-start', backgroundColor: colors.indigoSoft, borderRadius: radii.sm, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  chooseText: { color: colors.indigo, fontWeight: '800', fontSize: 13 },
  removeButton: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10 },
  remove: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  note: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 8 },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
});
