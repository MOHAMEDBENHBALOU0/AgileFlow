import React, { useState } from 'react';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { formatAttachmentSize, getAttachmentFileName, getAttachmentMimeType, getAttachmentValidationError, MAX_ATTACHMENT_SIZE } from '../../services/taskService';
import { colors, radii } from '../../theme';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function getExtension(name) {
  const extension = String(name || '').split('.').pop();
  return extension && extension !== name ? extension.toUpperCase() : 'FILE';
}

function getFileIcon(name) {
  const extension = getExtension(name);
  if (['PNG', 'JPG', 'JPEG'].includes(extension)) return 'IMG';
  if (extension === 'PDF') return 'PDF';
  if (['DOC', 'DOCX'].includes(extension)) return 'DOC';
  if (['XLS', 'XLSX', 'CSV'].includes(extension)) return 'XLS';
  return 'FILE';
}

export default function TaskAttachments({
  attachments = [], onAddAttachment, onDownload, onDelete, canAdd, canDelete, isLoading, error: externalError,
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const pickAttachment = async () => {
    setError('');
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (result.canceled) return;
      const asset = result.assets?.[0];
      if (!asset) return;
      let selectedAsset = { ...asset, name: getAttachmentFileName(asset) };
      if (selectedAsset.fileCopyUri) selectedAsset = { ...selectedAsset, uri: selectedAsset.fileCopyUri };
      if (String(selectedAsset.uri || '').startsWith('content://')) {
        const safeName = String(selectedAsset.name || `attachment-${Date.now()}`).replace(/[\\/:*?"<>|]/g, '_');
        const localUri = `${FileSystem.cacheDirectory}${Date.now()}-${safeName}`;
        await FileSystem.copyAsync({ from: selectedAsset.uri, to: localUri });
        selectedAsset = { ...selectedAsset, uri: localUri };
      }
      if (selectedAsset.size == null && selectedAsset.uri) {
        const info = await FileSystem.getInfoAsync(selectedAsset.uri, { size: true });
        selectedAsset = { ...selectedAsset, size: info.size };
      }
      const validationError = getAttachmentValidationError(selectedAsset);
      if (validationError) {
        setError(validationError);
        return;
      }
      setBusy(true);
      const mimeType = getAttachmentMimeType(selectedAsset);
      if (!mimeType) { setError('Unsupported file format. The selected file has no supported extension.'); return; }
      const addResult = await onAddAttachment({ name: selectedAsset.name, type: mimeType, mimeType, fileSize: selectedAsset.size, uri: selectedAsset.uri });
      if (addResult?.success === false) setError(addResult.error);
    } catch (requestError) {
      setError(requestError?.message || 'The file could not be uploaded.');
    } finally { setBusy(false); }
  };

  const openAttachment = async (attachment) => {
    setError('');
    setBusy(true);
    try {
      const result = await onDownload(attachment);
      const base64 = await blobToBase64(result.blob);
      const fileUri = `${FileSystem.cacheDirectory}${result.fileName || attachment.name || `attachment-${attachment.id}`}`;
      await FileSystem.writeAsStringAsync(fileUri, base64, { encoding: FileSystem.EncodingType.Base64 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(fileUri, { mimeType: result.mimeType });
      else setError('File downloaded, but sharing is unavailable on this device.');
    } catch (requestError) {
      setError(requestError?.message || 'The attachment could not be downloaded.');
    } finally { setBusy(false); }
  };

  const confirmDelete = (attachment) => Alert.alert(
    'Delete attachment',
    `Delete ${attachment.name || 'this file'}? The task will not be deleted.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: async () => {
      setError(''); setBusy(true);
      try {
        const result = await onDelete(attachment);
        if (result?.success === false) setError(result.error);
      } catch (requestError) { setError(requestError?.message || 'The attachment could not be deleted.'); }
      finally { setBusy(false); }
    } }]
  );

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title}>Attachments</Text>
        {canAdd ? <TouchableOpacity disabled={busy} onPress={pickAttachment} style={styles.addButton}><Text style={styles.add}>{busy ? 'Uploading…' : '+ Add attachment'}</Text></TouchableOpacity> : null}
      </View>
      {isLoading ? <View style={styles.loading}><ActivityIndicator color="#2563EB" /><Text style={styles.muted}>Loading attachments…</Text></View> : attachments.length ? attachments.map((attachment) => (
        <View key={attachment.id} style={styles.file}>
          <View style={styles.fileIcon}><Text style={styles.fileIconText}>{getFileIcon(attachment.name)}</Text></View>
          <View style={styles.fileDetails}>
            <Text style={styles.fileName}>{attachment.name}</Text>
            <Text style={styles.fileType}>{attachment.type} · {formatAttachmentSize(attachment.fileSize)}</Text>
            <View style={styles.fileActions}>
              <TouchableOpacity disabled={busy} onPress={() => openAttachment(attachment)}><Text style={styles.action}>Open / Share</Text></TouchableOpacity>
              {canDelete ? <TouchableOpacity disabled={busy} onPress={() => confirmDelete(attachment)}><Text style={styles.delete}>Delete</Text></TouchableOpacity> : null}
            </View>
          </View>
        </View>
      )) : <Text style={styles.muted}>No attachments yet.</Text>}
      {externalError || error ? <Text style={styles.error}>{externalError || error}</Text> : null}
      <Text style={styles.note}>Allowed files are limited to {MAX_ATTACHMENT_SIZE / (1024 * 1024)} MB and are validated by the backend.</Text>
    </View>
  );
}

export { MAX_ATTACHMENT_SIZE };

const styles = StyleSheet.create({
  section: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, padding: 18, marginTop: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#111827', fontSize: 17, fontWeight: '700', marginBottom: 12 },
  addButton: { backgroundColor: colors.indigoSoft, borderRadius: radii.sm, paddingHorizontal: 10, paddingVertical: 8 },
  add: { color: colors.indigo, fontSize: 13, fontWeight: '800' },
  file: { flexDirection: 'row', borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: 11, marginBottom: 8 },
  fileIcon: { width: 44, height: 44, borderRadius: radii.sm, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  fileIconText: { color: colors.indigo, fontSize: 10, fontWeight: '800' },
  fileDetails: { flex: 1 },
  fileName: { color: '#374151', fontWeight: '600', fontSize: 13 },
  fileType: { color: '#9CA3AF', fontSize: 11, marginTop: 4 },
  fileActions: { flexDirection: 'row', marginTop: 9 },
  action: { color: colors.indigo, fontSize: 12, fontWeight: '800', marginRight: 18 },
  delete: { color: colors.danger, fontSize: 12, fontWeight: '800' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 8 },
  muted: { color: colors.textMuted, fontSize: 13 },
  note: { color: colors.textMuted, fontSize: 11, marginTop: 12 },
  error: { color: colors.danger, fontSize: 12, marginTop: 8 },
});
