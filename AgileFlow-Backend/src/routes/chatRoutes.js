const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { createWorkspaceMembershipLoader } = require('../middleware/workspaceMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { createChatRepository } = require('../models/chatModel');
const { createChatService } = require('../services/chatService');
const { createChatController } = require('../controllers/chatController');
const validators = require('../validators/chatValidators');

function createChatRouter({ chatService, notificationService, workspaceRepository = undefined } = {}) {
  const router = express.Router();
  const controller = createChatController(chatService || createChatService({ notificationService }));
  const loadMembership = createWorkspaceMembershipLoader(workspaceRepository || require('../models/workspaceModel').createWorkspaceRepository());
  router.use(authenticateToken);
  const protect = (validation, handler) => [validation, handleValidationErrors, loadMembership, handler];
  router.get('/:workspaceId/chat/conversations', ...protect(validators.workspace, controller.list));
  router.get('/:workspaceId/chat/conversations/group', ...protect(validators.workspace, controller.group));
  router.post('/:workspaceId/chat/conversations/private', ...protect(validators.privateConversation, controller.private));
  router.get('/:workspaceId/chat/conversations/:conversationId', ...protect(validators.conversation, controller.details));
  router.get('/:workspaceId/chat/conversations/:conversationId/messages', ...protect(validators.messages, controller.messages));
  router.post('/:workspaceId/chat/conversations/:conversationId/messages', ...protect(validators.sendMessage, controller.sendMessage));
  return router;
}

module.exports = { createChatRouter };
