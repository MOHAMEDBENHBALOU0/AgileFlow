const express = require('express');
const healthRoutes = require('./healthRoutes');
const { createAuthRouter } = require('./authRoutes');
const { createWorkspaceRouter } = require('./workspaceRoutes');
const { createProjectRouter } = require('./projectRoutes');
const { createTaskRouter } = require('./taskRoutes');
const { createSprintRouter } = require('./sprintRoutes');

function createRoutes(options = {}) {
  const router = express.Router();
  router.use('/health', healthRoutes);
  router.use('/auth', createAuthRouter(options));
  router.use('/workspaces', createWorkspaceRouter(options));
  router.use('/workspaces', createProjectRouter(options));
  router.use('/workspaces', createTaskRouter(options));
  router.use('/workspaces', createSprintRouter(options));
  return router;
}

module.exports = createRoutes;
