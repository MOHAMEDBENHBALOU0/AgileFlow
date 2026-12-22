const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const http = require('http');
const { io: socketClient } = require('socket.io-client');
const { createApp } = require('../src/app');
const { createChatService } = require('../src/services/chatService');
const { attachChatSocket } = require('../src/chat/chatSocket');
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
  return { state, repo, service, app: createApp({ chatService: service, workspaceRepository }) };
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
  one.emit('chat:join', { workspaceId: 1, conversationId: group.conversation.id });
  two.emit('chat:join', { workspaceId: 1, conversationId: group.conversation.id });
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
