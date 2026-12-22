require('dotenv').config();

const { createApp } = require('./src/app');
const { env } = require('./src/config/env');
const http = require('http');
const { Server } = require('socket.io');
const { attachChatSocket } = require('./src/chat/chatSocket');
const { createChatService } = require('./src/services/chatService');
const { createNotificationService } = require('./src/services/notificationService');
const { createTaskService } = require('./src/services/taskService');

const notificationService = createNotificationService();
let io;
const taskService = createTaskService({
  notificationService,
  realtime: (event) => io ? io.to(`task:workspace:${event.workspaceId}`).emit(event.type, event) : undefined,
});
const app = createApp({ notificationService, taskService });
const server = http.createServer(app);
io = new Server(server, { cors: { origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((item) => item.trim()) } });
notificationService.setRealtimeDelivery((notification) => io.to(`notification:user:${notification.recipientUserId}`).emit('notification:new', notification));
attachChatSocket(io, { notificationService, chatService: createChatService({ notificationService }), taskService });
server.listen(env.port, () => {
  console.log(`AgileFlow backend listening on port ${env.port}`);
});

function shutdown(signal) {
  console.log(`${signal} received; shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
