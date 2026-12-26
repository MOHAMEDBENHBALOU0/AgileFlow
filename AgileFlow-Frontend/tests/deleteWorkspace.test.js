import React from 'react';
import { act, create } from 'react-test-renderer';
import { TextInput } from 'react-native';
import WorkspaceSettingsScreen from '../src/screens/workspace/WorkspaceSettingsScreen';
import { DialogProvider } from '../src/context/DialogContext';
import { WorkspaceProvider, useWorkspace } from '../src/context/WorkspaceContext';
import { ProjectProvider, useProject } from '../src/context/ProjectContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { leaveWorkspaceScreens } from '../src/navigation/navigationRef';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/NotificationContext', () => ({ useNotifications: () => ({ refresh: mockRefresh }) }));
jest.mock('../src/navigation/navigationRef', () => ({ leaveWorkspaceScreens: jest.fn(), navigationRef: { isReady: () => false, addListener: () => () => {} } }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
const mockRefresh = jest.fn();

const api = { listWorkspaces: jest.fn(), listWorkspaceMembers: jest.fn(), listProjects: jest.fn(), deleteWorkspace: jest.fn() };
let state;
function Probe() { state = { ...useWorkspace(), projects: useProject().projects }; return null; }

let mounted;
// Unmounting cancels the toast timer, which would otherwise fire during the next test file.
afterEach(async () => { await act(async () => { mounted?.unmount(); }); });

async function mount(role) {
  jest.clearAllMocks();
  const session = { api, status: 'authenticated', user: { id: 1 } };
  useAuthentication.mockReturnValue(session);
  api.listWorkspaces.mockResolvedValue({ workspaces: [{ id: 7, name: 'Launch', role, memberCount: 3, createdBy: 1 }, { id: 8, name: 'Other', role: 'Owner', memberCount: 1, createdBy: 1 }] });
  api.listWorkspaceMembers.mockResolvedValue({ members: [] });
  api.listProjects.mockImplementation(async (id) => ({ projects: [{ id: id * 10, workspaceId: id, name: `P${id}` }] }));
  let tree;
  await act(async () => { tree = create(<WorkspaceProvider><ProjectProvider><DialogProvider><Probe /><WorkspaceSettingsScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} route={{ params: { workspaceId: 7 } }} /></DialogProvider></ProjectProvider></WorkspaceProvider>); });
  mounted = tree;
  const find = (label) => tree.root.findAll((node) => node.props.accessibilityLabel === label && typeof node.type === 'string');
  const button = (label) => tree.root.findAll((node) => node.props.label === label && node.props.onPress)[0];
  return { tree, find, button, text: () => JSON.stringify(tree.toJSON()) };
}

test('needs the typed name, then deletes, clears cached data and goes to the dashboard', async () => {
  const app = await mount('Owner');
  api.deleteWorkspace.mockResolvedValue({ message: 'ok' });
  expect(state.projects).toHaveLength(2);
  await act(async () => { app.button('Delete workspace').props.onPress(); });
  expect(app.button('Delete').props.disabled).toBe(true);
  await act(async () => { app.tree.root.findByType(TextInput).props.onChangeText('launch'); });
  expect(app.button('Delete').props.disabled).toBe(true);
  await act(async () => { app.tree.root.findByType(TextInput).props.onChangeText('Launch'); });
  expect(app.button('Delete').props.disabled).toBe(false);
  expect(api.deleteWorkspace).not.toHaveBeenCalled();
  await act(async () => { app.button('Delete').props.onPress(); });
  expect(api.deleteWorkspace).toHaveBeenCalledWith(7);
  expect(state.workspaces.map((item) => item.id)).toEqual([8]);
  expect(state.projects.map((item) => item.workspaceId)).toEqual([8]);
  expect(leaveWorkspaceScreens).toHaveBeenCalledWith(7);
  expect(mockRefresh).toHaveBeenCalled();
});

test('cancelling changes nothing, and a server error keeps the workspace and is explained', async () => {
  const app = await mount('Admin');
  await act(async () => { app.button('Delete workspace').props.onPress(); });
  await act(async () => { app.button('Cancel').props.onPress(); });
  expect(api.deleteWorkspace).not.toHaveBeenCalled();
  api.deleteWorkspace.mockRejectedValue(new Error('Internal server error'));
  await act(async () => { app.button('Delete workspace').props.onPress(); });
  await act(async () => { app.tree.root.findByType(TextInput).props.onChangeText('Launch'); });
  await act(async () => { app.button('Delete').props.onPress(); });
  expect(app.text()).toContain('Launch was not deleted. Internal server error');
  expect(state.workspaces).toHaveLength(2);
  expect(leaveWorkspaceScreens).not.toHaveBeenCalled();
});

test('a member does not get the delete action', async () => {
  const app = await mount('Member');
  expect(app.button('Delete workspace')).toBeUndefined();
  expect(app.text()).toContain('Only an owner or admin can delete this workspace.');
});
