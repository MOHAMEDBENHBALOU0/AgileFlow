import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Avatar from './Avatar';
import PremiumButton from './PremiumButton';
import { pickSquareImage } from '../../services/imageService';
import { createStyles } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export function isLocalImageUri(uri) {
  return typeof uri === 'string' && /^(file|content|ph):\/\//i.test(uri);
}

export default function ImagePickerField({ label, value, onChange, onAssetChange, fallbackLetter = 'A' }) {
  const styles = useStyles();
  const [error, setError] = useState('');

  const chooseImage = async () => {
    setError('');
    const { asset, error: pickError } = await pickSquareImage();
    if (pickError) setError(pickError);
    if (!asset) return;
    onChange(asset.uri);
    onAssetChange?.(asset);
  };

  const removeImage = () => { setError(''); onChange(''); onAssetChange?.(null); };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Avatar name={fallbackLetter} uri={value} size={68} />
        <View style={styles.actions}>
          <PremiumButton size="sm" variant="secondary" icon={value ? 'refresh-cw' : 'image'} label={value ? 'Replace' : 'Choose image'} onPress={chooseImage} />
          {value ? <PremiumButton size="sm" variant="ghost" icon="trash-2" label="Remove" onPress={removeImage} /> : null}
        </View>
      </View>
      <Text style={[styles.note, error && styles.error]}>{error || 'PNG or JPG, up to 5 MB.'}</Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  container: { marginBottom: spacing.md },
  label: { ...typography.label, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  actions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  note: { ...typography.caption, marginTop: 8 },
  error: { color: colors.danger },
}));
