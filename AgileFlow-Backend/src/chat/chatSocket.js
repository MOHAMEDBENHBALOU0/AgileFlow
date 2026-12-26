const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { createChatService } = require('../services/chatService');
const { createTaskService } = require('../services/taskService');
const { createWorkspaceRepository } = require('../models/workspaceModel');
const { AppError } = require('../utils/appError');

const MAX_TIMER_DELAY = 2 ** 31 - 1;

function createTokenFromSocket(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken) return authToken;
  const header = socket.handshake?.headers?.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// Takes one person, or everybody, out of all the rooms of a workspace on their open sockets.
function revokeWorkspaceAccess(io, workspaceId, userId = null) {
  for (const socket of io.sockets.sockets.values()) {
    if (userId === null || socket.data.userId === Number(userId)) socket.data.leaveWorkspace?.(Number(workspaceId));
  }
}

function attachChatSocket(io, { chatService = createChatService(), notificationService = null, taskService = createTaskService(), workspaceRepository = createWorkspaceRepository() } = {}) {
  const presence = new Map();
  io.use((socket, next) => {
    try {
      const token = createTokenFromSocket(socket);
      const payload = jwt.verify(token || '', env.jwt.secret);
      if (!payload.userId) return next(new Error('Authentication required'));
      socket.data.userId = Number(payload.userId);
      socket.data.expiresAt = payload.exp ? payload.exp * 1000 : null;
      return next();
    } catch { return next(new Error('Invalid or expired token')); }
  });

  const updatePresence = (workspaceId, userId, online, socketId) => {
    const key = `${workspaceId}:${userId}`;
    const set = presence.get(key) || new Set();
    if (online) set.add(socketId); else set.delete(socketId);
    if (set.size) presence.set(key, set); else presence.delete(key);
    io.to(`chat:workspace:${workspaceId}`).emit('chat:presence', { workspaceId: Number(workspaceId), userId: Number(userId), online: set.size > 0 });
  };

  io.on('connection', (socket) => {
    const { userId, expiresAt } = socket.data;
    const conversations = new Map(); // conversationId -> workspaceId, for the conversations joined here
    const exits = new Map(); // room -> how many times this socket was taken out of it
    const exitsOf = (...rooms) => rooms.map((room) => exits.get(room) || 0).join();
    const recordExit = (room) => exits.set(room, (exits.get(room) || 0) + 1);
    // A join waits for the database. If the socket left or lost access meanwhile, that answer is out of date.
    const requireNoExit = (before, ...rooms) => {
      if (exitsOf(...rooms) !== before) throw new AppError(409, 'You left before the join was finished', 'JOIN_CANCELLED');
    };
    const leaveConversation = (conversationId) => {
      const workspaceId = conversations.get(conversationId);
      if (workspaceId === undefined) return;
      conversations.delete(conversationId);
      socket.leave(`chat:conversation:${conversationId}`);
      notificationService?.setUserConversation(userId, conversationId, false, socket.id);
      if ([...conversations.values()].includes(workspaceId)) return;
      socket.leave(`chat:workspace:${workspaceId}`);
      updatePresence(workspaceId, userId, false, socket.id);
    };
    socket.data.leaveWorkspace = (workspaceId) => {
      recordExit(`chat:workspace:${workspaceId}`);
      recordExit(`task:workspace:${workspaceId}`);
      for (const [conversationId, owner] of [...conversations]) if (owner === workspaceId) leaveConversation(conversationId);
      socket.leave(`task:workspace:${workspaceId}`);
    };
    // The REST API refuses an expired token, so a socket must not outlive it either.
    const lifetime = expiresAt === null ? Infinity : Math.max(expiresAt - Date.now(), 0);
    const expiryTimer = lifetime <= MAX_TIMER_DELAY ? setTimeout(() => socket.disconnect(true), lifetime) : null;

    socket.join(`notification:user:${userId}`);
    socket.on('chat:join', async (payload = {}, acknowledge) => {
      try {
        const workspaceId = Number(payload.workspaceId);
        const conversationId = Number(payload.conversationId);
        const rooms = [`chat:workspace:${workspaceId}`, `chat:conversation:${conversationId}`];
        const before = exitsOf(...rooms);
        const conversation = await chatService.getConversation(workspaceId, conversationId, userId);
        requireNoExit(before, ...rooms);
        if (!socket.connected) return;
        conversations.set(conversationId, workspaceId);
        socket.join(rooms);
        updatePresence(workspaceId, userId, true, socket.id);
        // Presence is only broadcast when it changes, so tell this socket who is already here.
        for (const key of presence.keys()) {
          const [presentIn, presentId] = key.split(':').map(Number);
          if (presentIn === workspaceId && presentId !== userId) socket.emit('chat:presence', { workspaceId, userId: presentId, online: true });
        }
        notificationService?.setUserConversation(userId, conversationId, true, socket.id);
        if (acknowledge) acknowledge({ ok: true, conversation: conversation.conversation });
      } catch (error) { if (acknowledge) acknowledge({ ok: false, error: error.message }); else socket.emit('chat:error', { error: error.message }); }
    });
    socket.on('chat:leave', (payload = {}) => {
      const conversationId = Number(payload.conversationId);
      recordExit(`chat:conversation:${conversationId}`);
      leaveConversation(conversationId);
    });
    socket.on('chat:send', async (payload = {}, acknowledge) => {
      try {
        const result = await chatService.sendMessage(Number(payload.workspaceId), Number(payload.conversationId), socket.data.userId, payload.content);
        io.to(`chat:conversation:${Number(payload.conversationId)}`).emit('chat:message', result.message);
        if (acknowledge) acknowledge({ ok: true, message: result.message });
      } catch (error) { if (acknowledge) acknowledge({ ok: false, error: error.message, code: error.code }); else socket.emit('chat:error', { error: error.message, code: error.code }); }
    });
    socket.on('chat:typing', async (payload = {}) => {
      try {
        await chatService.requireConversation(Number(payload.workspaceId), Number(payload.conversationId), socket.data.userId);
        socket.to(`chat:conversation:${Number(payload.conversationId)}`).emit('chat:typing', { conversationId: Number(payload.conversationId), userId: socket.data.userId, isTyping: Boolean(payload.isTyping) });
      } catch { /* Access errors are intentionally not disclosed through typing events. */ }
    });
    socket.on('task:workspace_join', async (payload = {}, acknowledge) => {
      try {
        const workspaceId = Number(payload.workspaceId);
        const room = `task:workspace:${workspaceId}`;
        const before = exitsOf(room);
        const membership = await workspaceRepository.findMembership(workspaceId, userId);
        if (!membership) throw new AppError(404, 'Workspace membership required', 'WORKSPACE_ACCESS_DENIED');
        requireNoExit(before, room);
        socket.join(room);
        if (acknowledge) acknowledge({ ok: true, workspaceId });
      } catch (error) {
        if (acknowledge) acknowledge({ ok: false, error: error.message, code: error.code });
      }
    });
    socket.on('task:workspace_leave', (payload = {}) => {
      const room = `task:workspace:${Number(payload.workspaceId)}`;
      recordExit(room);
      socket.leave(room);
    });
    socket.on('disconnect', () => {
      clearTimeout(expiryTimer);
      for (const conversationId of [...conversations.keys()]) leaveConversation(conversationId);
    });
  });
  return io;
}

module.exports = { attachChatSocket, revokeWorkspaceAccess };
