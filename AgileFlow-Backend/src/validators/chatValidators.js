const { body, param, query } = require('express-validator');

const workspaceId = param('workspaceId').isInt({ min: 1 }).withMessage('workspaceId must be a positive integer');
const conversationId = param('conversationId').isInt({ min: 1 }).withMessage('conversationId must be a positive integer');
const userId = body('user_id').isInt({ min: 1 }).withMessage('user_id must be a positive integer');
const messageContent = body('content').isString().trim().isLength({ min: 1, max: 4000 }).withMessage('content must be 1 to 4000 characters');

module.exports = {
  workspace: [workspaceId],
  privateConversation: [workspaceId, userId],
  conversation: [workspaceId, conversationId],
  messages: [workspaceId, conversationId, query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be from 1 to 100'), query('before').optional().isInt({ min: 1 }).withMessage('before must be a positive message ID')],
  sendMessage: [workspaceId, conversationId, messageContent]
};
