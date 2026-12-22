import React from 'react';
import { act, create } from 'react-test-renderer';
import { Text } from 'react-native';
import ChatHomeScreen from '../src/screens/chat/ChatHomeScreen';
import { useChat } from '../src/context/ChatContext';
import { useWorkspace } from '../src/context/WorkspaceContext';
import { useAuthentication } from '../src/context/AuthenticationContext';

jest.mock('../src/context/ChatContext', () => ({ useChat: jest.fn() }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: jest.fn() }));
jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));

describe('ChatHomeScreen private recipients', () => {
  test('loads workspace members and excludes the authenticated user', async () => {
    const refreshConversations = jest.fn().mockResolvedValue([]);
    const listMembers = jest.fn().mockResolvedValue([
      { id: 11, name: 'Current user', role: 'Owner' },
      { id: 12, name: 'Teammate', role: 'Member' },
    ]);
    useChat.mockReturnValue({ conversations: [], refreshConversations, openGroup: jest.fn(), openPrivate: jest.fn(), isLoading: false, error: null });
    useWorkspace.mockReturnValue({ workspaces: [{ id: 7, name: 'Workspace' }], listMembers });
    useAuthentication.mockReturnValue({ user: { id: 11 } });
    let renderer;
    await act(async () => {
      renderer = create(<ChatHomeScreen navigation={{ navigate: jest.fn(), goBack: jest.fn() }} route={{ params: { workspaceId: 7 } }} />);
    });
    expect(listMembers).toHaveBeenCalledWith(7);
    const labels = renderer.root.findAllByType(Text).map((item) => (
      Array.isArray(item.props.children) ? item.props.children.join('') : item.props.children
    ));
    expect(labels).not.toContain('Message Current user');
    expect(labels).toContain('Message Teammate');
  });
});
