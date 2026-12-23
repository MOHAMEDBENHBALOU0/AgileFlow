import React from 'react';
import { act, create } from 'react-test-renderer';
import { Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import ProfileScreen from '../src/screens/account/ProfileScreen';
import PersonAvatar from '../src/components/common/PersonAvatar';
import { toImageFile } from '../src/services/imageService';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { useWorkspace } from '../src/context/WorkspaceContext';

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: jest.fn() }));
jest.mock('../src/context/DialogContext', () => ({ useDialog: () => ({ toast: jest.fn() }) }));

const user = { id: 1, fullName: 'Alex Carter', email: 'alex@example.com', avatarUrl: '/media/images/old.png' };
const picked = { uri: 'file:///cache/new.jpg', mimeType: 'image/jpeg', fileSize: 1000 };
const photos = (tree) => tree.root.findAllByType(Image).map((node) => node.props.source.uri);
const press = (tree, label) => act(async () => { await tree.root.findAll((node) => node.props.accessibilityLabel === label && node.props.onPress)[0].props.onPress(); });

async function renderProfile(updateAvatar) {
  useAuthentication.mockReturnValue({ user, updateAvatar });
  useWorkspace.mockReturnValue({ workspaces: [] });
  let tree;
  await act(async () => { tree = create(<ProfileScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} />); });
  return tree;
}

test('previews the picked photo and only uploads it on save', async () => {
  const updateAvatar = jest.fn(async () => ({ success: true }));
  const tree = await renderProfile(updateAvatar);
  expect(photos(tree)[0]).toMatch(/^http.*\/media\/images\/old\.png$/);
  ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [picked] });
  await press(tree, 'Change profile photo');
  expect(photos(tree)).toEqual([picked.uri]);
  expect(updateAvatar).not.toHaveBeenCalled();
  await press(tree, 'Save photo');
  expect(updateAvatar).toHaveBeenCalledWith(picked, expect.any(Function));
});

test('keeps the previous photo when the upload fails or is cancelled', async () => {
  const tree = await renderProfile(jest.fn(async () => ({ success: false, error: 'The upload was interrupted.' })));
  ImagePicker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [picked] });
  await press(tree, 'Change profile photo');
  await press(tree, 'Save photo');
  expect(JSON.stringify(tree.toJSON())).toContain('The upload was interrupted.');
  await press(tree, 'Cancel');
  expect(photos(tree)[0]).toMatch(/old\.png$/);
});

test('validates the type and size of an image', () => {
  expect(toImageFile({ uri: 'file:///cache/x.jpg', fileName: 'IMG_1.HEIC', mimeType: 'image/jpeg' }).file).toEqual({ uri: 'file:///cache/x.jpg', name: 'image.jpg', mimeType: 'image/jpeg' });
  expect(toImageFile({ uri: 'content://media/3', mimeType: 'image/png' }).file.name).toBe('image.png');
  expect(toImageFile({ uri: 'file:///cache/x.gif', mimeType: 'image/gif' }).error).toMatch(/PNG or JPG/);
  expect(toImageFile({ ...picked, fileSize: 5 * 1024 * 1024 + 1 }).error).toMatch(/too large/);
});

test('every identity uses the newest known photo, never a local address from the record', async () => {
  useAuthentication.mockReturnValue({ user });
  useWorkspace.mockReturnValue({ workspaces: [{ id: 7, members: [{ id: 2, avatarUrl: '/media/images/member.png' }] }] });
  let tree;
  await act(async () => { tree = create(<><PersonAvatar userId={1} name="Alex" avatarUrl="/media/images/stale.png" /><PersonAvatar userId={2} name="Priya" /><PersonAvatar userId={3} name="Left" avatarUrl="http://10.0.0.9:3000/media/images/left.png" /></>); });
  expect(photos(tree).map((uri) => uri.split('/').pop())).toEqual(['old.png', 'member.png', 'left.png']);
  expect(photos(tree)[2]).not.toContain('10.0.0.9');
});
