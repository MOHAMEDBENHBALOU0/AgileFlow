require('dotenv').config();

const { createApp } = require('./src/app');
const { env } = require('./src/config/env');
const http = require('http');
const { Server } = require('socket.io');
const { attachChatSocket, revokeWorkspaceAccess } = require('./src/chat/chatSocket');
const { createChatService } = require('./src/services/chatService');
const { createNotificationService } = require('./src/services/notificationService');
const { createTaskService } = require('./src/services/taskService');
const { createEmailService } = require('./src/services/emailService');

const notificationService = createNotificationService();
let io;
const taskService = createTaskService({
  notificationService,
  realtime: (event) => io ? io.to(`task:workspace:${event.workspaceId}`).emit(event.type, event) : undefined,
});
// The people concerned get the event in their own room, then leave the rooms of the workspace.
function announceWorkspaceChange({ type, workspaceId, deletedBy, memberIds, userId }) {
  if (!io) return;
  if (type === 'workspace:deleted') {
    io.to(memberIds.map((id) => `notification:user:${id}`)).emit(type, { workspaceId, deletedBy });
    revokeWorkspaceAccess(io, workspaceId);
  } else if (type === 'workspace:member_removed') {
    revokeWorkspaceAccess(io, workspaceId, userId);
    io.to(`notification:user:${userId}`).emit(type, { workspaceId, userId });
  }
}
const app = createApp({ notificationService, taskService, workspaceRealtime: announceWorkspaceChange });
const server = http.createServer(app);
io = new Server(server, { cors: { origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((item) => item.trim()) } });
notificationService.setRealtimeDelivery((notification) => io.to(`notification:user:${notification.recipientUserId}`).emit('notification:new', notification));
attachChatSocket(io, { notificationService, chatService: createChatService({ notificationService }), taskService });
server.listen(env.port, () => {
  console.log(`AgileFlow backend listening on port ${env.port}`);
  createEmailService().checkDelivery();
});

function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
