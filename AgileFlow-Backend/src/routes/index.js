const express = require('express');
const healthRoutes = require('./healthRoutes');
const { createAuthRouter } = require('./authRoutes');
const { createWorkspaceRouter } = require('./workspaceRoutes');
const { createProjectRouter } = require('./projectRoutes');
const { createTaskRouter } = require('./taskRoutes');
const { createSprintRouter } = require('./sprintRoutes');
const { createChatRouter } = require('./chatRoutes');
const { createNotificationRouter } = require('./notificationRoutes');
const { createUserRouter } = require('./userRoutes');
const { createNotificationService } = require('../services/notificationService');

function createRoutes(options = {}) {
  const router = express.Router();
  const notificationService = options.notificationService || createNotificationService();
  const scopedOptions = { ...options, notificationService };
  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRouter(scopedOptions));
  router.use('/users', createUserRouter(scopedOptions));
  router.use('/workspaces', createWorkspaceRouter(scopedOptions));
  router.use('/workspaces', createProjectRouter(scopedOptions));
  router.use('/workspaces', createTaskRouter(scopedOptions));
  router.use('/workspaces', createSprintRouter(scopedOptions));
  router.use('/workspaces', createChatRouter(scopedOptions));
  router.use('/notifications', createNotificationRouter(scopedOptions));
  return router;
}

module.exports = createRoutes;
