import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useWorkspace } from '../../context/WorkspaceContext';
import ImagePickerField from '../../components/common/ImagePickerField';

export default function CreateWorkspaceScreen({ navigation }) {
  const { createWorkspace, uploadWorkspaceImage, maxWorkspaces, isMutating } = useWorkspace();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [imageAsset, setImageAsset] = useState(null);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError('Workspace Name is required.');
      return;
    }
    const result = await createWorkspace({
      name: trimmedName,
      description: description.trim(),
      imageUri: imageAsset ? '' : imageUri.trim(),
    });

    if (!result.success) {
      setError(result.error);
      return;
    }

    if (imageAsset) {
      const upload = await uploadWorkspaceImage(result.workspace.id, imageAsset.uri, imageAsset.fileName || imageAsset.name || 'workspace.jpg', imageAsset.mimeType || imageAsset.type || 'image/jpeg');
      if (!upload.success) { setError(upload.error); return; }
    }
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Create Workspace</Text>
          <Text style={styles.subtitle}>Set up a shared space for your team.</Text>

          <View style={styles.form}>
            <Text style={styles.label}>Workspace Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(value) => { setName(value); setError(''); }}
              placeholder="e.g. Product Launch"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="words"
              maxLength={60}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={description}
              onChangeText={setDescription}
              placeholder="What is this Workspace for?"
              placeholderTextColor="#9CA3AF"
              multiline
              maxLength={180}
            />

            <ImagePickerField label="Workspace Image (optional)" value={imageUri} onChange={(value) => { setImageUri(value); setImageAsset(null); }} onAssetChange={setImageAsset} fallbackLetter={name || 'W'} />

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Text style={styles.note}>You can belong to up to {maxWorkspaces} Workspaces.</Text>

            <View style={styles.footer}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createButton} onPress={handleCreate} disabled={isMutating}>
                <Text style={styles.createText}>{isMutating ? 'Creating…' : 'Create'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, padding: 22 },
  backButton: { alignSelf: 'flex-start', marginBottom: 28 },
  backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' },
  title: { color: '#111827', fontSize: 28, fontWeight: 'bold' },
  subtitle: { color: '#6B7280', fontSize: 14, marginTop: 7, marginBottom: 25 },
  form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  label: { color: '#374151', fontSize: 14, fontWeight: '600', marginBottom: 9, marginTop: 4 },
  input: { height: 52, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, color: '#111827', fontSize: 14, marginBottom: 19 },
  multiline: { height: 95, paddingTop: 14, textAlignVertical: 'top' },
  error: { color: '#B91C1C', fontSize: 13, marginBottom: 10 },
  note: { color: '#9CA3AF', fontSize: 12, marginBottom: 22 },
  footer: { flexDirection: 'row', gap: 10 },
  cancelButton: { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#4B5563', fontSize: 15, fontWeight: '700' },
  createButton: { flex: 1, height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  createText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
