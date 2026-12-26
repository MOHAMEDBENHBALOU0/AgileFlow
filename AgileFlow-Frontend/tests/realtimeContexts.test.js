import React from 'react';
import { AppState } from 'react-native';
import { act, create } from 'react-test-renderer';
import { io } from 'socket.io-client';
import { ChatProvider, useChat } from '../src/context/ChatContext';
import { NotificationProvider } from '../src/context/NotificationContext';
import { TaskProvider } from '../src/context/TaskContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { useWorkspace } from '../src/context/WorkspaceContext';
import { leaveWorkspaceScreens } from '../src/navigation/navigationRef';

jest.mock('socket.io-client', () => ({ io: jest.fn() }));
jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/ProjectContext', () => ({ useProject: () => ({ refreshProjects: jest.fn() }) }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: jest.fn() }));
jest.mock('../src/navigation/navigationRef', () => ({ leaveWorkspaceScreens: jest.fn(), cancelPendingOpen: jest.fn(), openFromNotification: jest.fn() }));
jest.mock('../src/services/pushNotifications', () => ({ enablePush: async () => 'unsupported', isPushSupported: () => false }));

let sockets;
function fakeSocket() {
  const handlers = {};
  const socket = {
    connected: false, sent: [], answers: {},
    on: (event, handler) => { handlers[event] = handler; },
    connect: jest.fn(() => { socket.connected = true; handlers.connect?.(); }),
    disconnect: jest.fn(() => { socket.connected = false; }),
    emit: (event, payload, answer) => { socket.sent.push([event, payload]); if (answer && socket.answers[event]) answer(...socket.answers[event]); },
    timeout: () => ({ emit: socket.emit }),
    receive: (event, payload) => handlers[event]?.(payload),
    drop: () => { socket.connected = false; handlers.disconnect?.(); },
  };
  sockets.push(socket);
  return socket;
}
const sentBy = (socket, event) => socket.sent.filter(([name]) => name === event).map(([, payload]) => payload);
const message = (id, conversationId = 5) => ({ id, conversationId, senderId: 2, content: `m${id}`, createdAt: '2026-12-25T10:00:00.000Z' });

let api; let session; let workspace; let mounted; let chat;
function Probe() { chat = useChat(); return null; }
async function render(element) { await act(async () => { if (mounted) mounted.update(element); else mounted = create(element); }); }

beforeEach(() => {
  jest.clearAllMocks();
  sockets = []; mounted = null;
  io.mockImplementation(fakeSocket);
  api = {
    getAuthToken: jest.fn(async () => 'token'),
    getChatConversation: jest.fn(async (workspaceId, id) => ({ conversation: { id, workspaceId, type: 'group', participants: [] } })),
    listChatMessages: jest.fn(async () => ({ messages: [message(1)], pagination: { hasMore: false, nextBefore: null } })),
    listNotifications: jest.fn(async () => ({ notifications: [] })), getUnreadNotificationCount: jest.fn(async () => ({ count: 0 })), getNotificationPreferences: jest.fn(async () => ({ preferences: {} })),
  };
  session = { api, status: 'authenticated' };
  workspace = { workspaces: [{ id: 7 }, { id: 8 }], dropWorkspace: jest.fn() };
  useAuthentication.mockImplementation(() => session);
  useWorkspace.mockImplementation(() => workspace);
});
afterEach(async () => { await act(async () => { mounted?.unmount(); }); });

describe.each([['chat', ChatProvider], ['notification', NotificationProvider], ['task', TaskProvider]])('%s connection', (name, Provider) => {
  test('sends the token, and closes at sign-out', async () => {
    await render(<Provider />);
    expect(sockets).toHaveLength(1);
    expect(sockets[0].auth).toEqual({ token: 'token' });
    expect(sockets[0].connect).toHaveBeenCalledTimes(1);
    session = { api, status: 'unauthenticated' };
    await render(<Provider />);
    expect(sockets[0].disconnect).toHaveBeenCalled();
    expect(sockets).toHaveLength(1);
  });

  test('never opens when the session ends before the token is read', async () => {
    let giveToken;
    api.getAuthToken.mockReturnValue(new Promise((resolve) => { giveToken = resolve; }));
    await render(<Provider />);
    session = { api, status: 'unauthenticated' };
    await render(<Provider />);
    await act(async () => { giveToken('token'); });
    expect(sockets[0].connect).not.toHaveBeenCalled();
  });
});

describe('task rooms', () => {
  test('follow the workspace list without reopening the connection, and are joined again after a reconnection', async () => {
    await render(<TaskProvider />);
    const [socket] = sockets;
    expect(sentBy(socket, 'task:workspace_join')).toEqual([{ workspaceId: 7 }, { workspaceId: 8 }]);
    workspace = { ...workspace, workspaces: [{ id: 7, name: 'Renamed' }, { id: 9 }] };
    await render(<TaskProvider />);
    expect(sockets).toHaveLength(1);
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(sentBy(socket, 'task:workspace_join').slice(2)).toEqual([{ workspaceId: 9 }]);
    expect(sentBy(socket, 'task:workspace_leave')).toEqual([{ workspaceId: 8 }]);
    socket.sent.length = 0;
    await act(async () => { socket.drop(); socket.connect(); });
    expect(sentBy(socket, 'task:workspace_join')).toEqual([{ workspaceId: 7 }, { workspaceId: 9 }]);
  });

  test('a removed member forgets the workspace, and joins again once it is back in the list', async () => {
    await render(<TaskProvider />);
    const [socket] = sockets;
    await act(async () => { socket.receive('workspace:member_removed', { workspaceId: 7, userId: 2 }); });
    expect(workspace.dropWorkspace).toHaveBeenCalledWith(7);
    expect(leaveWorkspaceScreens).toHaveBeenCalledWith(7);
    workspace = { ...workspace, workspaces: [{ id: 8 }] };
    await render(<TaskProvider />);
    socket.sent.length = 0;
    workspace = { ...workspace, workspaces: [{ id: 7 }, { id: 8 }] };
    await render(<TaskProvider />);
    expect(sentBy(socket, 'task:workspace_join')).toEqual([{ workspaceId: 7 }]);
  });

  test('a member removed while offline finds out when the connection returns', async () => {
    workspace = { ...workspace, workspaces: [{ id: 7 }] };
    await render(<TaskProvider />);
    const [socket] = sockets;
    expect(workspace.dropWorkspace).not.toHaveBeenCalled();
    socket.answers['task:workspace_join'] = [{ ok: false, code: 'WORKSPACE_ACCESS_DENIED' }];
    await act(async () => { socket.drop(); socket.connect(); });
    expect(workspace.dropWorkspace).toHaveBeenCalledWith(7);
  });
});

describe('open conversation', () => {
  const open = async (id) => { await act(async () => { await chat.loadConversation(7, id); }); };
  beforeEach(async () => { await render(<ChatProvider><Probe /></ChatProvider>); });

  test('is joined, left when another one opens, and left when its screen closes', async () => {
    const [socket] = sockets;
    await open(5);
    expect(sentBy(socket, 'chat:join')).toEqual([{ workspaceId: 7, conversationId: 5 }]);
    await open(6);
    expect(sentBy(socket, 'chat:leave')).toEqual([{ workspaceId: 7, conversationId: 5 }]);
    await act(async () => { chat.leaveConversation(5); });
    expect(chat.activeConversation.id).toBe(6);
    await act(async () => { chat.leaveConversation(6); });
    expect(sentBy(socket, 'chat:leave')).toHaveLength(2);
    expect(chat.activeConversation).toBeNull();
    await act(async () => { socket.receive('chat:message', message(9, 6)); });
    expect(chat.messages).toEqual([]);
  });

  test('is not joined when its screen closes before it has loaded', async () => {
    let answer;
    api.getChatConversation.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    await act(async () => { chat.loadConversation(7, 5); });
    await act(async () => { chat.leaveConversation(5); });
    await act(async () => { answer({ conversation: { id: 5, workspaceId: 7, type: 'group', participants: [] } }); });
    expect(chat.activeConversation).toBeNull();
    expect(chat.isLoading).toBe(false);
    expect(sentBy(sockets[0], 'chat:join')).toEqual([]);
  });

  test('is joined again after a reconnection, with the messages missed in between', async () => {
    const [socket] = sockets;
    await open(5);
    await act(async () => { socket.receive('chat:message', message(2)); socket.receive('chat:typing', { conversationId: 6, userId: 2, isTyping: true }); });
    expect(chat.typingUserId).toBeNull();
    api.listChatMessages.mockResolvedValue({ messages: [message(1), message(2), message(3)] });
    await act(async () => { socket.drop(); });
    expect(chat.connectionState).toBe('offline');
    await act(async () => { socket.connect(); });
    expect(sentBy(socket, 'chat:join')).toHaveLength(2);
    expect(chat.messages.map((item) => item.id)).toEqual([1, 2, 3]);
  });

  test('is left while the app is in the background, so that its messages are pushed', async () => {
    const listeners = AppState.addEventListener.mock.calls.filter(([event]) => event === 'change').map(([, listener]) => listener);
    const appBecomes = (state) => act(async () => { listeners.forEach((listener) => listener(state)); });
    const [socket] = sockets;
    await open(5);
    await appBecomes('inactive'); await appBecomes('active');
    expect(sentBy(socket, 'chat:leave')).toEqual([]);
    await appBecomes('background');
    expect(sentBy(socket, 'chat:leave')).toEqual([{ workspaceId: 7, conversationId: 5 }]);
    api.listChatMessages.mockResolvedValue({ messages: [message(1), message(2)] });
    await appBecomes('active');
    expect(sentBy(socket, 'chat:join')).toHaveLength(2);
    expect(chat.messages.map((item) => item.id)).toEqual([1, 2]);
  });

  test('closes when its workspace is no longer available', async () => {
    await open(5);
    workspace = { ...workspace, workspaces: [{ id: 8 }] };
    await render(<ChatProvider><Probe /></ChatProvider>);
    expect(chat.activeConversation).toBeNull();
    expect(chat.messages).toEqual([]);
  });

  test('a message without an answer is reported instead of blocking the next one', async () => {
    await open(5);
    sockets[0].answers['chat:send'] = [new Error('operation has timed out')];
    let result;
    await act(async () => { result = await chat.sendMessage('Hello'); });
    expect(result).toEqual({ success: false, error: 'The message could not be sent.' });
    expect(chat.isSending).toBe(false);
  });
});
