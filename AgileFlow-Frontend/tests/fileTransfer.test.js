import { File } from 'expo-file-system';
import { receiveFile, sendFile } from '../src/api/fileTransfer';
import { createApiClient } from '../src/api/apiClient';
import { extensionOf, toSafeFileName } from '../src/utils/fileNames';

const mockUpload = jest.fn();
const mockDownload = jest.fn();
const mockFiles = { missing: new Set(), copies: [], deleted: [] };

jest.mock('expo-file-system', () => {
  class MockFile {
    constructor(...parts) { this.uri = parts.join('/'); }
    get exists() { return !mockFiles.missing.has(this.uri); }
    get size() { return 4; }
    async copy(target) { if (mockFiles.missing.has(this.uri)) throw new Error('unreadable'); mockFiles.copies.push([this.uri, target.uri]); }
    delete() { mockFiles.deleted.push(this.uri); }
    createUploadTask(url, options) { return { uploadAsync: () => mockUpload(url, this.uri, options) }; }
    static createDownloadTask(url, target, options) { return { downloadAsync: () => mockDownload(url, target.uri, options) }; }
  }
  return { File: MockFile, Paths: { cache: 'file:///cache' }, UploadType: { MULTIPART: 1 } };
});

beforeEach(() => {
  jest.resetAllMocks();
  mockFiles.missing.clear(); mockFiles.copies.length = 0; mockFiles.deleted.length = 0;
  mockUpload.mockResolvedValue({ status: 200, body: JSON.stringify({ attachment: { id: 8 } }) });
});

const client = (options) => createApiClient({ getToken: () => 'jwt-token', isOffline: async () => false, fetchImpl: async () => ({ ok: true }), ...options });
const file = { uri: 'file:///cache/DocumentPicker/0f9c.pdf', name: 'Q4 report #2 (100%) été.pdf', mimeType: 'application/pdf' };

describe('uploads', () => {
  test('sends the file natively as multipart, with the real name beside it', async () => {
    const progress = [];
    mockUpload.mockImplementation(async (url, uri, options) => { options.onProgress({ bytesSent: 5, totalBytes: 10 }); return { status: 200, body: '{"attachment":{"id":8}}' }; });
    await expect(client().uploadTaskAttachment(7, 9, 4, file, { onProgress: (value) => progress.push(value) })).resolves.toEqual({ attachment: { id: 8 } });
    const [url, uri, options] = mockUpload.mock.calls[0];
    expect(url).toMatch(/\/workspaces\/7\/projects\/9\/tasks\/4\/attachments$/);
    expect(uri).toBe(file.uri);
    expect(options).toMatchObject({ httpMethod: 'POST', uploadType: 1, fieldName: 'file', mimeType: 'application/pdf', parameters: { file_name: file.name }, headers: { Authorization: 'Bearer jwt-token' } });
    expect(options.headers).not.toHaveProperty('Content-Type');
    expect(progress).toEqual([50]);
  });

  test('sends workspace, project and profile images to their endpoints', async () => {
    const image = { uri: 'file:///cache/a.png', name: 'image.png', mimeType: 'image/png' };
    const api = client();
    await api.uploadWorkspaceImage('7', image);
    await api.uploadProjectImage('7', '21', image);
    await api.uploadAvatar(image);
    expect(mockUpload.mock.calls.map(([url, , options]) => [url.split('/api')[1], options.fieldName])).toEqual([
      ['/workspaces/7/image', 'image'], ['/workspaces/7/projects/21/image', 'image'], ['/users/me/avatar', 'image'],
    ]);
  });

  test('copies a content address or a copy without the right extension first, then removes the copy', async () => {
    await sendFile('http://host/x', { file: { ...file, uri: 'content://media/42' }, fieldName: 'file' });
    await sendFile('http://host/x', { file: { ...file, uri: 'file:///cache/no-extension' }, fieldName: 'file' });
    expect(mockFiles.copies.map(([from]) => from)).toEqual(['content://media/42', 'file:///cache/no-extension']);
    expect(mockUpload.mock.calls.every(([, uri]) => /^file:\/\/\/cache\/upload-\d+-\d+\.pdf$/.test(uri))).toBe(true);
    expect(mockFiles.deleted).toHaveLength(2);
  });

  test('reports the reason given by the server and an unavailable file', async () => {
    const onUnauthorized = jest.fn();
    const api = client({ onUnauthorized });
    mockUpload.mockResolvedValueOnce({ status: 413, body: '{"error":"File exceeds the maximum allowed size","code":"FILE_TOO_LARGE"}' });
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ status: 413, code: 'FILE_TOO_LARGE', message: 'This file is too large for the server.' });
    mockUpload.mockResolvedValueOnce({ status: 422, body: '{"error":"Unsupported file type or MIME type","code":"INVALID_FILE_TYPE"}' });
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ status: 422, code: 'INVALID_FILE_TYPE', message: 'Unsupported file type or MIME type' });
    mockUpload.mockResolvedValueOnce({ status: 403, body: '{"error":"x","code":"INSUFFICIENT_ROLE"}' });
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ status: 403, message: 'You do not have permission to upload files here.' });
    mockUpload.mockResolvedValueOnce({ status: 502, body: '<html>' });
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ status: 502, message: 'The server could not save this file. Try again.' });
    expect(onUnauthorized).not.toHaveBeenCalled();
    mockUpload.mockResolvedValueOnce({ status: 401, body: '{"error":"Authentication required"}' });
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ status: 401, message: 'Your session has expired. Sign in again.' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    mockFiles.missing.add(file.uri);
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ code: 'FILE_UNAVAILABLE' });
    mockFiles.missing.clear();
    mockUpload.mockRejectedValueOnce(new Error("Call to function 'FileSystemUploadTask.start' has been rejected. Caused by: Missing 'READ' permission for accessing the file."));
    await expect(api.uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ code: 'FILE_UNAVAILABLE', message: expect.stringMatching(/did not allow/) });
  });

  test.each([
    ['the phone is offline', { isOffline: async () => true }, 'OFFLINE', /not connected to a network/],
    ['the backend does not answer', { fetchImpl: async () => { throw new TypeError('Network request failed'); } }, 'SERVER_UNREACHABLE', /does not answer\. Check your connection/],
    ['only the transfer broke', {}, 'TRANSFER_INTERRUPTED', /interrupted\. AgileFlow is still reachable/],
  ])('tells when %s', async (_, options, code, message) => {
    mockUpload.mockRejectedValueOnce(new Error('unexpected end of stream'));
    await expect(client(options).uploadTaskAttachment(7, 9, 4, file)).rejects.toMatchObject({ code, message: expect.stringMatching(message) });
  });

  test('logs the technical reason in development without the session token', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    mockUpload.mockRejectedValueOnce(new Error('unexpected end of stream'));
    await expect(client().uploadTaskAttachment(7, 9, 4, file)).rejects.toBeTruthy();
    const text = JSON.stringify(log.mock.calls);
    log.mockRestore();
    expect(text).toContain('unexpected end of stream');
    expect(text).toContain('TRANSFER_INTERRUPTED');
    expect(text).not.toMatch(/jwt-token|Authorization|Bearer/);
  });
});

describe('downloads', () => {
  test('streams to the cache with the session and returns the local address', async () => {
    const progress = [];
    mockDownload.mockImplementation(async (url, uri, options) => { options.onProgress({ bytesWritten: 1, totalBytes: 4 }); options.onProgress({ bytesWritten: 1, totalBytes: -1 }); });
    await expect(client().downloadTaskAttachment(7, 9, 4, 8, '8-spec.pdf', { onProgress: (value) => progress.push(value) })).resolves.toBe('file:///cache/8-spec.pdf');
    expect(mockDownload).toHaveBeenCalledWith(expect.stringMatching(/\/attachments\/8\/download$/), 'file:///cache/8-spec.pdf', expect.objectContaining({ headers: { Authorization: 'Bearer jwt-token' } }));
    expect(progress).toEqual([25, null]);
  });

  test.each([
    ['Unable to download a file: HTTP 404', 404, /no longer on the server/],
    ['Unable to download a file: server returned HTTP 403', 403, /do not have access/],
    ['Unable to download a file: response has status 500', 500, /could not send/],
  ])('explains "%s"', async (message, status, expected) => {
    mockDownload.mockRejectedValueOnce(new Error(message));
    await expect(client().downloadTaskAttachment(7, 9, 4, 8, 'x.pdf')).rejects.toMatchObject({ status, message: expect.stringMatching(expected) });
  });

  test('ends the session on 401 and explains a lost connection', async () => {
    const onUnauthorized = jest.fn();
    mockDownload.mockRejectedValueOnce(new Error('HTTP 401'));
    await expect(client({ onUnauthorized }).downloadTaskAttachment(7, 9, 4, 8, 'x.pdf')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalled();
    mockDownload.mockRejectedValueOnce(new Error('timeout'));
    await expect(client().downloadTaskAttachment(7, 9, 4, 8, 'x.pdf')).rejects.toMatchObject({ code: 'TRANSFER_INTERRUPTED' });
    expect(await receiveFile('http://host/x', { fileName: 'a.pdf' })).toBe(new File('file:///cache', 'a.pdf').uri);
  });
});

test('local file names are safe in an address, short, and keep their extension', () => {
  expect(toSafeFileName('Q4 report #2 (100%) été?.PDF')).toBe('Q4_report__2_(100_)_ete_.pdf');
  expect(toSafeFileName('日本語.docx')).toBe('___.docx');
  expect(toSafeFileName(`${'a'.repeat(300)}.xlsx`)).toBe(`${'a'.repeat(60)}.xlsx`);
  expect(encodeURI(toSafeFileName('a b%20c&d.txt'))).toBe('a_b_20c_d.txt');
  expect(extensionOf('archive.tar.GZ')).toBe('gz');
  expect(extensionOf('/folder.v2/README')).toBe('');
});
