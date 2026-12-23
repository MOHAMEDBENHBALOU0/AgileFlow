import React from 'react';
import { act, create } from 'react-test-renderer';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import TaskAttachments from '../src/components/task/TaskAttachments';

const mockPreview = { canPreview: jest.fn(), preview: jest.fn() };
jest.mock('expo-file-system', () => ({ File: class { constructor(uri) { this.uri = uri; } get exists() { return true; } canPreview(options) { return mockPreview.canPreview(this.uri, options); } preview(options) { return mockPreview.preview(this.uri, options); } } }));
jest.mock('../src/api/fileTransfer', () => ({ copyToAppCache: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('../src/context/DialogContext', () => ({ useDialog: () => ({ confirm: jest.fn(), toast: jest.fn() }) }));

const attachment = { id: 1, name: 'Q4 report #2.csv', type: 'text/csv', fileSize: 10 };
beforeEach(() => { jest.clearAllMocks(); mockPreview.canPreview.mockResolvedValue(true); mockPreview.preview.mockResolvedValue(undefined); });

async function press(label, props) {
  let tree;
  await act(async () => { tree = create(<TaskAttachments attachments={[attachment]} canAdd {...props} />); });
  const button = tree.root.findAll((node) => (node.props.accessibilityLabel === label || node.props.label === label) && node.props.onPress)[0];
  await act(async () => { await button.props.onPress(); });
  return JSON.stringify(tree.toJSON());
}
const open = (onDownload) => press(`Open ${attachment.name}`, { onDownload });
const add = async (asset, onAddAttachment = jest.fn(async () => ({ success: true }))) => {
  DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [asset] });
  return { text: await press('Add attachment', { onAddAttachment }), onAddAttachment };
};

test('opens a downloaded attachment in the viewer of the device', async () => {
  await open(async () => 'file:///cache/1-Q4_report__2.csv');
  expect(mockPreview.preview).toHaveBeenCalledWith('file:///cache/1-Q4_report__2.csv', { mimeType: 'text/csv', title: attachment.name });
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});

test('offers the share sheet when no app can show the file', async () => {
  mockPreview.canPreview.mockResolvedValue(false);
  await open(async () => 'file:///cache/a.csv');
  expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/a.csv', { mimeType: 'text/csv', dialogTitle: attachment.name });
});

test('shows why an attachment could not be opened', async () => {
  expect(await open(async () => { throw new Error('This file is no longer on the server.'); })).toContain('no longer on the server');
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});

test.each([
  ['Q4 report #2 (100% final)?.pdf', 'application/octet-stream', 'application/pdf'],
  ['photo.JPG', 'image/jpg', 'image/jpeg'],
  ['letter.docx', 'application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['data.csv', 'text/comma-separated-values', 'text/csv'],
])('uploads %s with its real name and standard type', async (name, mimeType, expected) => {
  const { onAddAttachment } = await add({ uri: 'file:///cache/DocumentPicker/0f9c.bin', name, mimeType, size: 100 });
  expect(onAddAttachment).toHaveBeenCalledWith({ name, mimeType: expected, fileSize: 100, uri: 'file:///cache/DocumentPicker/0f9c.bin' }, expect.any(Function));
});

test('refuses files that are too large, empty or unsupported before uploading', async () => {
  for (const [asset, reason] of [
    [{ name: 'a.pdf', size: 10 * 1024 * 1024 + 1 }, 'too large'], [{ name: 'a.pdf', size: 0 }, 'empty'], [{ name: 'a.exe', size: 5 }, 'Unsupported file format'],
  ]) {
    const { text, onAddAttachment } = await add({ uri: 'file:///cache/a', ...asset });
    expect(text).toContain(reason);
    expect(onAddAttachment).not.toHaveBeenCalled();
  }
});

test('shows the reason when the server refuses the upload', async () => {
  const { text } = await add({ uri: 'file:///cache/a.pdf', name: 'a.pdf', size: 5 }, jest.fn(async () => ({ success: false, error: 'File exceeds the maximum allowed size' })));
  expect(text).toContain('File exceeds the maximum allowed size');
});

test('shows the upload problem instead of an older loading problem, and offers to reload the list', async () => {
  const onRetry = jest.fn();
  let tree;
  await act(async () => { tree = create(<TaskAttachments attachments={[]} error="Unable to reach AgileFlow." onRetry={onRetry} canAdd onAddAttachment={async () => ({ success: false, error: 'This file is too large for the server.' })} />); });
  expect(JSON.stringify(tree.toJSON())).toContain('Try again');
  await act(async () => { tree.root.findAll((node) => node.props.accessibilityRole === 'button' && node.props.onPress === onRetry)[0].props.onPress(); });
  expect(onRetry).toHaveBeenCalled();
  DocumentPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///cache/a.pdf', name: 'a.pdf', size: 5 }] });
  await act(async () => { await tree.root.findAll((node) => (node.props.accessibilityLabel === 'Add attachment' || node.props.label === 'Add attachment') && node.props.onPress)[0].props.onPress(); });
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('too large for the server');
  expect(text).not.toContain('Unable to reach AgileFlow.');
});
