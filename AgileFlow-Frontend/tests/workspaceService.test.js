import { normalizeJoinCode, normalizeMember, normalizeWorkspace } from '../src/services/workspaceService';

test('normalizes workspace management records to frontend models', () => {
  expect(normalizeWorkspace({ id: '3', createdBy: '8', name: 'Workspace', imageUrl: null, memberCount: '2' })).toMatchObject({ id: 3, createdBy: 8, imageUri: '', memberCount: 2 });
  expect(normalizeMember({ id: '9', fullName: 'A Member', role: 'Admin' })).toMatchObject({ id: 9, name: 'A Member', role: 'Admin' });
  expect(normalizeJoinCode({ id: '4', workspaceId: '3', createdBy: '8', maxUses: '100', usageCount: '1', isActive: 1 })).toMatchObject({ id: 4, workspaceId: 3, createdBy: 8, maxUses: 100, usageCount: 1, isActive: true });
});
