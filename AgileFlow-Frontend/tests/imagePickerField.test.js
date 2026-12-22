import { isLocalImageUri } from '../src/components/common/ImagePickerField';

test('distinguishes local gallery URIs from persisted image URLs', () => {
  expect(isLocalImageUri('file:///cache/workspace.jpg')).toBe(true);
  expect(isLocalImageUri('content://media/external/images/1')).toBe(true);
  expect(isLocalImageUri('https://cdn.example.com/workspace.jpg')).toBe(false);
  expect(isLocalImageUri('')).toBe(false);
});
