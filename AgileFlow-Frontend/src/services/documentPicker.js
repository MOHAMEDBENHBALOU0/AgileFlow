import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { copyToAppCache } from '../api/fileTransfer';
import { getAttachmentFileName, getAttachmentMimeType, getAttachmentValidationError, withKnownExtension } from './taskService';

/**
 * Lets the person choose one document. Resolves to { file, discard }, { error }, or {} when cancelled.
 *
 * On Android the picker's own copy is not used: Expo Go stores it in a folder it then forbids the
 * app to read (expo/expo#54988). The content:// address can be read, but only for a limited time,
 * so the file is copied into the app's cache straight away. Call discard() after the upload.
 */
export async function pickDocument({ platform = Platform.OS } = {}) {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: platform !== 'android' });
  const asset = picked.canceled ? null : picked.assets?.[0];
  if (!asset) return {};

  const name = withKnownExtension(getAttachmentFileName(asset), asset.mimeType);
  const needsCopy = /^content:/i.test(asset.uri);
  // Some providers report 0 when they do not know the size. The size of the copy decides then.
  const declared = { name, mimeType: asset.mimeType, size: needsCopy ? asset.size || null : asset.size };
  const declaredError = getAttachmentValidationError(declared);
  if (declaredError) return { error: declaredError };

  const file = { name, mimeType: getAttachmentMimeType(declared), fileSize: asset.size, uri: asset.uri };
  if (!needsCopy) return { file, discard: () => {} };

  const copy = await copyToAppCache({ uri: asset.uri, name });
  const copyError = getAttachmentValidationError({ ...declared, size: copy.size });
  if (copyError) { copy.discard(); return { error: copyError }; }
  return { file: { ...file, uri: copy.uri, fileSize: copy.size }, discard: copy.discard };
}
