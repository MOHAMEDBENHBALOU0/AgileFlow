const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const http = require('http');
const { io: socketClient } = require('socket.io-client');
const { createApp } = require('../src/app');
const { createChatService } = require('../src/services/chatService');
const { attachChatSocket, revokeWorkspaceAccess } = require('../src/chat/chatSocket');
const { Server } = require('socket.io');
const { env } = require('../src/config/env');
const fs = require('fs');
const path = require('path');

function setup() {
  const state = { conversations: [], participants: [], messages: [], nextConversation: 1, nextMessage: 1 };
  const members = new Map([[1, 'Owner'], [2, 'Member'], [3, 'Member']]);
  const users = { 1: ['Owner User', 'owner@example.com'], 2: ['Member User', 'member@example.com'], 3: ['Other User', 'other@example.com'] };
  const repo = {
    async findMembership(workspaceId, userId) { return Number(workspaceId) === 1 && members.has(Number(userId)) ? { workspace_id: 1, user_id: Number(userId), role: members.get(Number(userId)) } : null; },
    async findGroupConversation(workspaceId) { return state.conversations.find((item) => item.workspace_id === Number(workspaceId) && item.conversation_type === 'group') || null; },
    async findPrivateConversation(workspaceId, one, two) { return state.conversations.find((item) => item.workspace_id === Number(workspaceId) && item.conversation_type === 'private' && item.participant_one_id === Number(one) && item.participant_two_id === Number(two)) || null; },
    async createConversation(input) { const row = { id: state.nextConversation++, workspace_id: Number(input.workspaceId), conversation_type: input.type, participant_one_id: input.participantOneId, participant_two_id: input.participantTwoId, created_at: new Date(), updated_at: new Date() }; state.conversations.push(row); return row.id; },
    async addParticipant(conversationId, userId) { state.participants.push({ conversation_id: Number(conversationId), user_id: Number(userId) }); },
    async findConversation(id, workspaceId) { return state.conversations.find((item) => item.id === Number(id) && item.workspace_id === Number(workspaceId)) || null; },
    async canAccessConversation(id, workspaceId, userId) { const conversation = await this.findConversation(id, workspaceId); return Boolean(conversation && (conversation.conversation_type === 'group' ? members.has(Number(userId)) : state.participants.some((item) => item.conversation_id === Number(id) && item.user_id === Number(userId)))); },
    async listConversations(workspaceId, userId) { return state.conversations.filter((item) => item.workspace_id === Number(workspaceId) && (item.conversation_type === 'group' || state.participants.some((participant) => participant.conversation_id === item.id && participant.user_id === Number(userId)))); },
    async listParticipants(id) { return state.participants.filter((item) => item.conversation_id === Number(id)).map((item) => ({ user_id: item.user_id, full_name: users[item.user_id][0], email: users[item.user_id][1] })); },
    async createMessage(input) { const id = state.nextMessage++; state.messages.push({ id, conversation_id: Number(input.conversationId), sender_id: Number(input.senderId), content: input.content, created_at: new Date() }); return id; },
    async findMessage(id, conversationId) { const row = state.messages.find((item) => item.id === Number(id) && item.conversation_id === Number(conversationId)); return row ? { ...row, sender_name: users[row.sender_id][0], sender_email: users[row.sender_id][1] } : null; },
    async listMessages(conversationId, limit, beforeId) { return state.messages.filter((item) => item.conversation_id === Number(conversationId) && (beforeId == null || item.id < Number(beforeId))).sort((a, b) => b.id - a.id).slice(0, limit + 1).map((row) => ({ ...row, sender_name: users[row.sender_id][0], sender_email: users[row.sender_id][1] })); },
    async transaction(work) { return work(this); }
  };
  const service = createChatService({ repository: repo });
  const workspaceRepository = { findMembership: repo.findMembership.bind(repo) };
  return { state, repo, service, members, app: createApp({ chatService: service, workspaceRepository }) };
}

function auth(userId) { return `Bearer ${jwt.sign({ userId }, env.jwt.secret, { expiresIn: '1h' })}`; }

test('creates one workspace group and one private conversation per member pair', async () => {
  const context = setup();
  const first = await request(context.app).get('/api/workspaces/1/chat/conversations/group').set('Authorization', auth(1));
  const second = await request(context.app).get('/api/workspaces/1/chat/conversations/group').set('Authorization', auth(2));
  assert.equal(first.status, 200); assert.equal(second.body.conversation.id, first.body.conversation.id);
  const privateOne = await request(context.app).post('/api/workspaces/1/chat/conversations/private').set('Authorization', auth(1)).send({ user_id: 2 });
  const privateTwo = await request(context.app).post('/api/workspaces/1/chat/conversations/private').set('Authorization', auth(2)).send({ user_id: 1 });
  assert.equal(privateOne.body.conversation.id, privateTwo.body.conversation.id);
  assert.equal((await request(context.app).post('/api/workspaces/1/chat/conversations/private').set('Authorization', auth(1)).send({ user_id: 3 })).status, 200);
});

test('chat migration keeps foreign keys and uniqueness without the MySQL-incompatible shape check', () => {
  const sql = fs.readFileSync(path.join(__dirname, '../../database/migrations/005_chat.sql'), 'utf8');
  assert.doesNotMatch(sql, /chk_chat_conversation_shape/);
  assert.match(sql, /uq_chat_group_workspace/);
  assert.match(sql, /uq_chat_private_pair/);
  assert.match(sql, /fk_chat_conversations_group_workspace/);
  assert.match(sql, /fk_chat_conversations_participant_one/);
  assert.match(sql, /fk_chat_conversations_participant_two/);
});

test('protects private conversations and persists chronological paginated messages', async () => {
  const context = setup();
  const created = await request(context.app).post('/api/workspaces/1/chat/conversations/private').set('Authorization', auth(1)).send({ user_id: 2 });
  const id = created.body.conversation.id;
  assert.equal((await request(context.app).get(`/api/workspaces/1/chat/conversations/${id}`).set('Authorization', auth(3))).status, 403);
  for (const content of ['one', 'two', 'three']) await request(context.app).post(`/api/workspaces/1/chat/conversations/${id}/messages`).set('Authorization', auth(1)).send({ content });
  const page = await request(context.app).get(`/api/workspaces/1/chat/conversations/${id}/messages?limit=2`).set('Authorization', auth(2));
  assert.deepEqual(page.body.messages.map((item) => item.content), ['two', 'three']);
  assert.equal(page.body.pagination.hasMore, true);
  assert.equal((await request(context.app).post(`/api/workspaces/1/chat/conversations/${id}/messages`).set('Authorization', auth(1)).send({ content: '   ' })).status, 422);
});

test('authenticates sockets, delivers messages, typing, and presence events', async () => {
  const context = setup();
  const group = await context.service.getOrCreateGroup(1, 1);
  const server = http.createServer(context.app);
  const io = new Server(server, { cors: { origin: true } });
  attachChatSocket(io, { chatService: context.service });
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const one = socketClient(`http://127.0.0.1:${port}`, { auth: { token: jwt.sign({ userId: 1 }, env.jwt.secret) } });
  const two = socketClient(`http://127.0.0.1:${port}`, { auth: { token: jwt.sign({ userId: 2 }, env.jwt.secret) } });
  await Promise.all([new Promise((resolve) => one.on('connect', resolve)), new Promise((resolve) => two.on('connect', resolve))]);
  const received = new Promise((resolve) => two.once('chat:message', resolve));
  for (const client of [one, two]) await client.emitWithAck('chat:join', { workspaceId: 1, conversationId: group.conversation.id });
  one.emit('chat:typing', { workspaceId: 1, conversationId: group.conversation.id, isTyping: true });
  one.emit('chat:send', { workspaceId: 1, conversationId: group.conversation.id, content: 'Realtime hello' });
  const message = await received;
  assert.equal(message.content, 'Realtime hello'); assert.equal(message.senderId, 1);
  one.disconnect(); two.disconnect(); io.close(); await new Promise((resolve) => server.close(resolve));
});

test('delivers task events only to members who join the authorized workspace task room', async () => {
  const context = setup();
  const server = http.createServer(context.app);
  const io = new Server(server, { cors: { origin: true } });
  attachChatSocket(io, { chatService: context.service, workspaceRepository: { findMembership: context.repo.findMembership.bind(context.repo) } });
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const member = socketClient(`http://127.0.0.1:${port}`, { auth: { token: jwt.sign({ userId: 2 }, env.jwt.secret) } });
  const outsider = socketClient(`http://127.0.0.1:${port}`, { auth: { token: jwt.sign({ userId: 99 }, env.jwt.secret) } });
  await Promise.all([new Promise((resolve) => member.on('connect', resolve)), new Promise((resolve) => outsider.on('connect', resolve))]);

  const received = new Promise((resolve) => member.once('task:updated', resolve));
  let outsiderReceived = false;
  outsider.once('task:updated', () => { outsiderReceived = true; });
  const denied = await new Promise((resolve) => outsider.emit('task:workspace_join', { workspaceId: 1 }, resolve));
  const joined = await new Promise((resolve) => member.emit('task:workspace_join', { workspaceId: 1 }, resolve));
  assert.equal(denied.ok, false);
  assert.equal(joined.ok, true);
  io.to('task:workspace:1').emit('task:updated', { taskId: 4, workspaceId: 1, task: { id: 4, status: 'Done' } });
  const event = await received;
  assert.equal(event.task.id, 4);
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(outsiderReceived, false);
  member.disconnect(); outsider.disconnect(); io.close(); await new Promise((resolve) => server.close(resolve));
});

test('rejects unauthenticated socket connections', async () => {
  const context = setup(); const server = http.createServer(context.app); const io = new Server(server); attachChatSocket(io, { chatService: context.service });
  await new Promise((resolve) => server.listen(0, resolve));
  const client = socketClient(`http://127.0.0.1:${server.address().port}`, { auth: { token: 'bad-token' }, reconnection: false });
  const error = await new Promise((resolve) => client.once('connect_error', resolve));
  assert.match(error.message, /Invalid or expired token|Authentication required/);
  client.disconnect(); io.close(); await new Promise((resolve) => server.close(resolve));
});

async function startSockets(options = {}) {
  const context = setup();
  const group = { workspaceId: 1, conversationId: (await context.service.getOrCreateGroup(1, 1)).conversation.id };
  const viewing = new Set();
  const notificationService = { setUserConversation: (userId, conversationId, online) => (online ? viewing.add(`${userId}:${conversationId}`) : viewing.delete(`${userId}:${conversationId}`)) };
  const server = http.createServer(context.app);
  const io = new Server(server);
  attachChatSocket(io, { chatService: context.service, notificationService, workspaceRepository: { findMembership: (...args) => context.repo.findMembership(...args) }, ...options });
  await new Promise((resolve) => server.listen(0, resolve));
  const clients = [];
  const connect = async (userId, claims = {}) => {
    const socket = socketClient(`http://127.0.0.1:${server.address().port}`, { auth: { token: jwt.sign({ userId, ...claims }, env.jwt.secret) }, reconnection: false });
    const received = [];
    socket.onAny((event, payload) => received.push([event, payload]));
    clients.push(socket);
    await new Promise((resolve, reject) => { socket.once('connect', resolve); socket.once('connect_error', reject); });
    return { socket, received, ask: (event, payload) => socket.timeout(3000).emitWithAck(event, payload) };
  };
  // An answer to a refused join: whatever was sent to this socket before it has arrived.
  const settle = (client) => client.ask('chat:join', { workspaceId: 1, conversationId: 0 });
  const close = async () => { clients.forEach((socket) => socket.disconnect()); io.close(); await new Promise((resolve) => server.close(resolve)); };
  return { ...context, io, group, viewing, connect, settle, close };
}

test('removing a member ends their live chat on every open socket, and only theirs', async () => {
  const context = await startSockets();
  try {
    const [owner, phone, tablet, colleague] = [await context.connect(1), await context.connect(2), await context.connect(2), await context.connect(3)];
    for (const client of [owner, phone, tablet, colleague]) assert.equal((await client.ask('chat:join', context.group)).ok, true);
    assert.equal((await phone.ask('task:workspace_join', { workspaceId: 1 })).ok, true);
    const say = async (content) => {
      owner.socket.emit('chat:typing', { ...context.group, isTyping: true });
      assert.equal((await owner.ask('chat:send', { ...context.group, content })).ok, true);
      context.io.to('task:workspace:1').emit('task:updated', { taskId: 4 });
      for (const client of [phone, tablet, colleague]) await context.settle(client);
    };
    const messages = (client) => client.received.filter(([event]) => event === 'chat:message').map(([, message]) => message.content);

    await say('before');
    context.members.delete(2);
    revokeWorkspaceAccess(context.io, 1, 2);
    for (const client of [phone, tablet]) { await context.settle(client); client.received.length = 0; }
    await say('secret');
    assert.deepEqual(phone.received, []); assert.deepEqual(tablet.received, []);
    assert.deepEqual(messages(colleague), ['before', 'secret']);
    assert.ok(colleague.received.some(([event, payload]) => event === 'chat:presence' && payload.userId === 2 && !payload.online));
    assert.equal(context.viewing.has(`2:${context.group.conversationId}`), false);
    assert.equal((await phone.ask('chat:join', context.group)).ok, false);
    assert.equal((await phone.ask('chat:send', { ...context.group, content: 'hi' })).ok, false);

    context.members.set(2, 'Member');
    assert.equal((await phone.ask('chat:join', context.group)).ok, true);
    await say('welcome back');
    assert.deepEqual(messages(phone), ['welcome back']);
  } finally { await context.close(); }
});

test('a join that was being checked during the removal does not let the member back in', async () => {
  const context = await startSockets();
  try {
    const member = await context.connect(2);
    const check = context.repo.findMembership;
    // The database answers "still a member" just before the removal, and the answer arrives after it.
    let release; let asked; let lookups = 0;
    const reached = new Promise((resolve) => { asked = resolve; });
    const held = new Promise((resolve) => { release = resolve; });
    context.repo.findMembership = async (...args) => { const result = await check(...args); lookups += 1; if (lookups === 2) asked(); await held; return result; };
    const joins = [member.ask('chat:join', context.group), member.ask('task:workspace_join', { workspaceId: 1 })];
    await reached; // Both requests, or a slow machine would revoke before the second one arrives.
    revokeWorkspaceAccess(context.io, 1, 2);
    release();
    assert.deepEqual((await Promise.all(joins)).map((answer) => answer.ok), [false, false]);
    assert.equal(context.io.sockets.adapter.rooms.has(`chat:conversation:${context.group.conversationId}`), false);
    assert.equal(context.io.sockets.adapter.rooms.has('task:workspace:1'), false);
  } finally { await context.close(); }
});

test('presence and viewed conversations end when a chat is closed or the connection drops', async () => {
  const context = await startSockets();
  const key = `2:${context.group.conversationId}`;
  const until = async (check) => { for (let i = 0; i < 100 && !check(); i += 1) await new Promise((resolve) => setTimeout(resolve, 10)); assert.ok(check()); };
  try {
    const [owner, member, outsider] = [await context.connect(1), await context.connect(2), await context.connect(99)];
    await member.ask('chat:join', context.group); await owner.ask('chat:join', context.group);
    await context.settle(owner);
    const online = (userId) => owner.received.filter(([event, payload]) => event === 'chat:presence' && payload.userId === userId).at(-1)?.[1].online;
    assert.equal(online(2), true, 'someone who joins later still learns who is here');
    assert.ok(context.viewing.has(key));
    member.socket.emit('chat:leave', context.group); await context.settle(member); await context.settle(owner);
    assert.equal(online(2), false); assert.equal(context.viewing.has(key), false);
    // Leaving a chat that was never joined must not reach the people in it.
    outsider.socket.emit('chat:leave', context.group); await context.settle(outsider); await context.settle(owner);
    assert.equal(online(99), undefined);
    await member.ask('chat:join', context.group);
    assert.ok(context.viewing.has(key));
    member.socket.disconnect();
    await until(() => !context.viewing.has(key));
    await until(() => online(2) === false);
  } finally { await context.close(); }
});

test('a socket is closed when its token expires, and long tokens stay connected', async () => {
  const context = await startSockets();
  try {
    const now = Math.floor(Date.now() / 1000);
    const [short, long] = [await context.connect(2, { exp: now + 2 }), await context.connect(1, { exp: now + 60 * 24 * 3600 })];
    assert.equal(await new Promise((resolve) => short.socket.once('disconnect', resolve)), 'io server disconnect');
    assert.equal(long.socket.connected, true);
  } finally { await context.close(); }
});
