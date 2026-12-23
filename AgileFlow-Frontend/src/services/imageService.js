import * as ImagePicker from 'expo-image-picker';
import { extensionOf } from '../utils/fileNames';

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MIME_BY_EXTENSION = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

/**
 * Checks a picked image and describes it for the upload: { file } or { error }.
 * The type comes from the picked copy, because the original name can still say
 * .HEIC after the picker converted the photo to JPG.
 */
export function toImageFile(asset) {
  if (!asset?.uri) return { error: 'Choose an image first.' };
  let extension = extensionOf(asset.uri.split(/[?#]/)[0]);
  if (!MIME_BY_EXTENSION[extension]) extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg' }[String(asset.mimeType).toLowerCase()];
  if (!extension) return { error: 'This image type is not supported. Choose a PNG or JPG.' };
  if (asset.fileSize > MAX_IMAGE_SIZE) return { error: 'This image is too large. Choose one of 5 MB or less.' };
  return { file: { uri: asset.uri, name: `image.${extension}`, mimeType: MIME_BY_EXTENSION[extension] } };
}

/** Opens the gallery with a square crop. Resolves to { asset }, { error } or {} when cancelled. */
export async function pickSquareImage() {
  try {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    const asset = result.canceled ? null : result.assets?.[0];
    if (!asset?.uri) return {};
    const { error } = toImageFile(asset);
    return error ? { error } : { asset };
  } catch (error) {
    return { error: error?.message || 'The photo library could not be opened.' };
  }
}
