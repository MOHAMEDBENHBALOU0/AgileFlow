import React from 'react';
import { act, create } from 'react-test-renderer';
import { WorkspaceProvider, useWorkspace } from '../src/context/WorkspaceContext';
import { useAuthentication } from '../src/context/AuthenticationContext';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));

const api = {
  listWorkspaces: jest.fn(), createWorkspace: jest.fn(), getWorkspace: jest.fn(), updateWorkspace: jest.fn(),
  listWorkspaceMembers: jest.fn(), submitJoinRequest: jest.fn(), listJoinRequests: jest.fn(), decideJoinRequest: jest.fn(),
};
let workspaceContext;
function Probe() { workspaceContext = useWorkspace(); return null; }

describe('WorkspaceContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthentication.mockReturnValue({ api, status: 'authenticated' });
    api.listWorkspaces.mockResolvedValue({ workspaces: [{ id: 7, name: 'Real workspace', description: null, imageUrl: null, createdBy: 4, role: 'Owner', memberCount: 1 }] });
  });

  test('loads and normalizes backend workspaces', async () => {
    await act(async () => { create(<WorkspaceProvider><Probe /></WorkspaceProvider>); });
    expect(workspaceContext.workspaces[0]).toMatchObject({ id: 7, imageUri: '', description: '', role: 'Owner' });
  });

  test('creates and refreshes a workspace', async () => {
    api.createWorkspace.mockResolvedValue({ workspace: { id: 8, name: 'New', createdBy: 4, role: 'Owner', memberCount: 1 } });
    await act(async () => { create(<WorkspaceProvider><Probe /></WorkspaceProvider>); });
    await act(async () => { await workspaceContext.createWorkspace({ name: 'New' }); });
    expect(api.createWorkspace).toHaveBeenCalledWith({ name: 'New', description: null, imageUrl: null });
    expect(api.listWorkspaces).toHaveBeenCalledTimes(2);
  });

  test('updates a workspace and submits a join request', async () => {
    api.updateWorkspace.mockResolvedValue({ workspace: { id: 7, name: 'Updated', createdBy: 4, role: 'Owner', memberCount: 1 } });
    api.submitJoinRequest.mockResolvedValue({ message: 'Join request submitted', workspaceId: 9 });
    await act(async () => { create(<WorkspaceProvider><Probe /></WorkspaceProvider>); });
    await act(async () => { await workspaceContext.updateWorkspace(7, { name: 'Updated' }); });
    const result = await workspaceContext.submitJoinRequest('ABC123');
    expect(api.updateWorkspace).toHaveBeenCalledWith(7, { name: 'Updated' });
    expect(api.submitJoinRequest).toHaveBeenCalledWith('ABC123');
    expect(result.success).toBe(true);
  });

  test('exposes API failures without falling back to mock data', async () => {
    api.listWorkspaces.mockRejectedValue(new Error('Backend unavailable'));
    await act(async () => { create(<WorkspaceProvider><Probe /></WorkspaceProvider>); });
    expect(workspaceContext.workspaces).toEqual([]);
    expect(workspaceContext.error).toBe('Backend unavailable');
  });
});
