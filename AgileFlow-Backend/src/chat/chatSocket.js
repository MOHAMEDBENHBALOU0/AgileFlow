const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { createChatService } = require('../services/chatService');
const { createTaskService } = require('../services/taskService');
const { createWorkspaceRepository } = require('../models/workspaceModel');

function createTokenFromSocket(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (typeof authToken === 'string' && authToken) return authToken;
  const header = socket.handshake?.headers?.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

function attachChatSocket(io, { chatService = createChatService(), notificationService = null, taskService = createTaskService(), workspaceRepository = createWorkspaceRepository() } = {}) {
  const presence = new Map();
  io.use((socket, next) => {
    try {
      const token = createTokenFromSocket(socket);
      const payload = jwt.verify(token || '', env.jwt.secret);
      if (!payload.userId) return next(new Error('Authentication required'));
      socket.data.userId = Number(payload.userId);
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
    socket.join(`notification:user:${socket.data.userId}`);
    socket.on('chat:join', async (payload = {}, acknowledge) => {
      try {
        const workspaceId = Number(payload.workspaceId);
        const conversationId = Number(payload.conversationId);
        const conversation = await chatService.getConversation(workspaceId, conversationId, socket.data.userId);
        socket.join(`chat:conversation:${conversationId}`);
        socket.join(`chat:workspace:${workspaceId}`);
        socket.data.workspaceIds = socket.data.workspaceIds || new Set();
        socket.data.workspaceIds.add(workspaceId);
        updatePresence(workspaceId, socket.data.userId, true, socket.id);
        notificationService?.setUserConversation(socket.data.userId, conversationId, true, socket.id);
        if (acknowledge) acknowledge({ ok: true, conversation: conversation.conversation });
      } catch (error) { if (acknowledge) acknowledge({ ok: false, error: error.message }); else socket.emit('chat:error', { error: error.message }); }
    });
    socket.on('chat:leave', (payload = {}) => {
      const workspaceId = Number(payload.workspaceId);
      const conversationId = Number(payload.conversationId);
      socket.leave(`chat:conversation:${conversationId}`);
      updatePresence(workspaceId, socket.data.userId, false, socket.id);
      notificationService?.setUserConversation(socket.data.userId, conversationId, false, socket.id);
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
        const membership = await workspaceRepository.findMembership(workspaceId, socket.data.userId);
        if (!membership) throw new Error('Workspace membership required');
        socket.join(`task:workspace:${workspaceId}`);
        socket.data.taskWorkspaceIds = socket.data.taskWorkspaceIds || new Set();
        socket.data.taskWorkspaceIds.add(workspaceId);
        if (acknowledge) acknowledge({ ok: true, workspaceId });
      } catch (error) {
        if (acknowledge) acknowledge({ ok: false, error: error.message });
      }
    });
    socket.on('task:workspace_leave', (payload = {}) => {
      const workspaceId = Number(payload.workspaceId);
      socket.leave(`task:workspace:${workspaceId}`);
      socket.data.taskWorkspaceIds?.delete(workspaceId);
    });
    socket.on('disconnect', () => {
      for (const workspaceId of socket.data.workspaceIds || []) updatePresence(workspaceId, socket.data.userId, false, socket.id);
      for (const conversationId of socket.rooms || []) if (String(conversationId).startsWith('chat:conversation:')) notificationService?.setUserConversation(socket.data.userId, Number(String(conversationId).split(':').pop()), false, socket.id);
    });
  });
  return io;
}

module.exports = { attachChatSocket };
