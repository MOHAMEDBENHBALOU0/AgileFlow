import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Opens a local file in the device's viewer, or offers the share sheet when nothing can show it. */
export async function openLocalFile(uri, { mimeType, title } = {}) {
  const file = new File(uri);
  try {
    if (await file.canPreview({ mimeType })) return await file.preview({ mimeType, title });
  } catch { /* the share sheet below still lets the person save or send the file */ }
  if (!(await Sharing.isAvailableAsync())) throw new Error('No app on this device can open this type of file.');
  return Sharing.shareAsync(uri, { mimeType, dialogTitle: title });
}
