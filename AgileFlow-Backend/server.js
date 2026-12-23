require('dotenv').config();

const { createApp } = require('./src/app');
const { env } = require('./src/config/env');
const http = require('http');
const { Server } = require('socket.io');
const { attachChatSocket } = require('./src/chat/chatSocket');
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
// Members get the event in their own room, then leave the rooms of the deleted workspace.
function announceWorkspaceDeleted({ type, workspaceId, deletedBy, memberIds }) {
  if (!io) return;
  io.to(memberIds.map((id) => `notification:user:${id}`)).emit(type, { workspaceId, deletedBy });
  io.in([`task:workspace:${workspaceId}`, `chat:workspace:${workspaceId}`]).socketsLeave([`task:workspace:${workspaceId}`, `chat:workspace:${workspaceId}`]);
}
const app = createApp({ notificationService, taskService, workspaceRealtime: announceWorkspaceDeleted });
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
