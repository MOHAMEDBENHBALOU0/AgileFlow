import { File, Paths, UploadType } from 'expo-file-system';
import { extensionOf } from '../utils/fileNames';

// Files are sent and received by the native layer. Expo's fetch cannot send a
// { uri, name, type } form part, and it would load the whole file into memory.
// `foreground` keeps iOS from handing the transfer to a background session.
const SESSION = 'foreground';

function transferError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

let copies = 0;

/** Copies a picked file into the app's own cache, where it stays readable. Resolves to { uri, size, discard }. */
export async function copyToAppCache({ uri, name }) {
  copies += 1;
  const copy = new File(Paths.cache, `upload-${Date.now()}-${copies}.${extensionOf(name)}`);
  const discard = () => { try { if (copy.exists) copy.delete(); } catch { /* the cache is cleaned by the system */ } };
  try {
    const source = new File(uri);
    await source.copy(copy);
    // expo-file-system before 58.0.14 writes an empty copy for some cloud documents.
    if (!copy.size) copy.write(await source.bytes());
  } catch (cause) {
    discard();
    throw Object.assign(transferError('FILE_UNAVAILABLE', 'The selected file could not be read. Choose it again.'), { cause });
  }
  return { uri: copy.uri, size: copy.size, discard };
}

// The server checks the extension of the uploaded copy, and a content:// address
// or a name without extension would not have a usable one.
async function readableSource({ uri, name }) {
  const source = new File(uri);
  const extension = extensionOf(name);
  if (/^file:/i.test(uri) && extensionOf(uri.split(/[?#]/)[0]) === extension) {
    if (!source.exists) throw transferError('FILE_UNAVAILABLE', 'The selected file is no longer available. Choose it again.');
    return { source };
  }
  const copy = await copyToAppCache({ uri, name });
  return { source: new File(copy.uri), dispose: copy.discard };
}

const percentOf = (done, total) => (total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null);

/** Uploads one file as multipart form data. Resolves to { status, body } for every HTTP status. */
export async function sendFile(url, { file, fieldName, parameters, headers, onProgress }) {
  const { source, dispose } = await readableSource(file);
  try {
    return await source.createUploadTask(url, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      sessionType: SESSION,
      fieldName,
      mimeType: file.mimeType,
      parameters,
      headers,
      onProgress: onProgress && (({ bytesSent, totalBytes }) => onProgress(percentOf(bytesSent, totalBytes))),
    }).uploadAsync();
  } finally {
    dispose?.();
  }
}

/** Downloads into the app cache and resolves to the local file address. */
export async function receiveFile(url, { fileName, headers, onProgress }) {
  const target = new File(Paths.cache, fileName);
  if (target.exists) target.delete();
  try {
    await File.createDownloadTask(url, target, {
      headers,
      sessionType: SESSION,
      onProgress: onProgress && (({ bytesWritten, totalBytes }) => onProgress(percentOf(bytesWritten, totalBytes))),
    }).downloadAsync();
  } catch (error) {
    // Both platforms only put the HTTP status in the text of the error.
    const status = Number(/(?:HTTP|status)\s+(\d{3})/i.exec(error?.message || '')?.[1]) || 0;
    throw Object.assign(error, { status });
  }
  return target.uri;
}
