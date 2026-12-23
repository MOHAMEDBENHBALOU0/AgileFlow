// Behaves like Expo Go on Android: the document picker's own copy lies in a folder the app may not
// read, and a content:// address works only until its temporary permission ends.
import * as DocumentPicker from 'expo-document-picker';
import { createApiClient } from '../src/api/apiClient';
import { pickDocument } from '../src/services/documentPicker';

const mockAppCache = 'file:///data/user/0/host.exp.exponent/cache/ExperienceData/agileflow';
const mockDisk = new Map();
const mockProvider = new Map();
const mockUploads = [];
const mockEmptyCopies = { on: false };
const PICKER_COPY = 'file:///data/user/0/host.exp.exponent/cache/DocumentPicker/0f9c.pdf';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  const read = (uri) => {
    const content = uri.startsWith('content:') ? mockProvider.get(uri) : uri.startsWith(`${mockAppCache}/`) && mockDisk.get(uri);
    if (content == null || content === false) throw new Error("Missing 'READ' permission for accessing the file.");
    return content;
  };
  class MockFile {
    constructor(...parts) { this.uri = parts.join('/'); }
    get exists() { try { read(this.uri); return true; } catch { return false; } }
    get size() { return this.exists ? read(this.uri).length : null; }
    async copy(target) { const content = read(this.uri); mockDisk.set(target.uri, mockEmptyCopies.on ? '' : content); }
    async bytes() { return read(this.uri); }
    write(content) { mockDisk.set(this.uri, content); }
    delete() { mockDisk.delete(this.uri); }
    createUploadTask(url, options) {
      return { uploadAsync: async () => { mockUploads.push({ url, options, partName: this.uri.split('/').pop(), content: read(this.uri) }); return { status: 201, body: '{"attachment":{"id":1}}' }; } };
    }
  }
  return { File: MockFile, Paths: { get cache() { return mockAppCache; } }, UploadType: { MULTIPART: 1 } };
});

const URI = 'content://com.android.providers.media.documents/document/document%3A42';
const api = createApiClient({ getToken: () => 'jwt-token', isOffline: async () => false, fetchImpl: async () => ({ ok: true }) });
const pick = (asset, content) => {
  mockProvider.set(URI, content);
  mockDisk.set(PICKER_COPY, content);
  DocumentPicker.getDocumentAsync.mockImplementation(async ({ copyToCacheDirectory }) => ({ canceled: false, assets: [{ size: content.length, ...asset, uri: copyToCacheDirectory ? PICKER_COPY : URI }] }));
  return pickDocument({ platform: 'android' });
};

beforeEach(() => { mockDisk.clear(); mockProvider.clear(); mockUploads.length = 0; });

test('the copy made by the picker cannot be uploaded, which was the reported error', async () => {
  mockDisk.set(PICKER_COPY, 'data');
  await expect(api.uploadTaskAttachment(7, 9, 4, { uri: PICKER_COPY, name: 'a.pdf', mimeType: 'application/pdf' })).rejects.toMatchObject({ code: 'FILE_UNAVAILABLE' });
  expect(mockUploads).toHaveLength(0);
});

test.each([
  ['Q4 report #2 (100%) été.pdf', 'application/pdf', 'application/pdf'],
  ['photo & notes.jpg', 'image/jpeg', 'image/jpeg'],
  ['capture 50%.png', 'image/png', 'image/png'],
  ['lettre #3.docx', 'application/octet-stream', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['notes, final.txt', 'text/plain', 'text/plain'],
  ['données.csv', 'text/comma-separated-values', 'text/csv'],
])('uploads %s from a content address, even after its permission has ended', async (name, mimeType, expectedType) => {
  const { file, discard } = await pick({ name, mimeType }, `content of ${name}`);
  expect(file).toMatchObject({ name, mimeType: expectedType });
  expect(file.uri.startsWith(`${mockAppCache}/upload-`)).toBe(true);
  mockProvider.clear();
  await api.uploadTaskAttachment(7, 9, 4, file);
  expect(mockUploads[0]).toMatchObject({ content: `content of ${name}`, options: { fieldName: 'file', mimeType: expectedType, uploadType: 1, parameters: { file_name: name } } });
  expect(mockUploads[0].partName).toMatch(new RegExp(`^upload-[\\d-]+\\.${name.split('.').pop()}$`));
  expect(Object.keys(mockUploads[0].options.headers)).toEqual(['Accept', 'Authorization']);
  discard();
  expect([...mockDisk.keys()]).toEqual([PICKER_COPY]);
});

test('uses the real size when the provider reports none or a wrong one', async () => {
  expect((await pick({ name: 'a.txt', mimeType: 'text/plain', size: 0 }, 'hello')).file.fileSize).toBe(5);
  expect((await pick({ name: 'a.txt', mimeType: 'text/plain', size: 0 }, '')).error).toMatch(/empty/);
  expect((await pick({ name: 'a.txt', mimeType: 'text/plain', size: 3 }, 'x'.repeat(10 * 1024 * 1024 + 1))).error).toMatch(/too large/);
  expect([...mockDisk.keys()].filter((uri) => uri.startsWith(mockAppCache))).toHaveLength(1);
});

test('still gets the content of a cloud document that Expo copies as an empty file', async () => {
  mockEmptyCopies.on = true;
  const { file } = await pick({ name: 'drive.pdf', mimeType: 'application/pdf' }, 'cloud content');
  mockEmptyCopies.on = false;
  expect(file.fileSize).toBe(13);
  await api.uploadTaskAttachment(7, 9, 4, file);
  expect(mockUploads[0].content).toBe('cloud content');
});

test('adds a missing extension from the type, and refuses unsupported files without copying them', async () => {
  expect((await pick({ name: 'Report 2.1 draft', mimeType: 'application/pdf' }, 'x')).error).toBeTruthy();
  expect((await pick({ name: 'Report', mimeType: 'application/pdf' }, 'x')).file.name).toBe('Report.pdf');
  expect((await pick({ name: 'tool.exe', mimeType: 'application/x-msdownload' }, 'x')).error).toMatch(/Unsupported/);
});

test('explains a file that can no longer be read, and does nothing when cancelled', async () => {
  DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'content://gone/1', name: 'a.pdf', mimeType: 'application/pdf', size: 5 }] });
  await expect(pickDocument()).rejects.toMatchObject({ code: 'FILE_UNAVAILABLE' });
  DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });
  expect(await pickDocument()).toEqual({});
});
