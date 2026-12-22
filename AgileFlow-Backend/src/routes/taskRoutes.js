const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { createWorkspaceMembershipLoader } = require('../middleware/workspaceMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { createTaskService } = require('../services/taskService');
const { createTaskController } = require('../controllers/taskController');
const validators = require('../validators/taskValidators');
const { uploadMiddleware } = require('../config/upload');

function createTaskRouter({ taskService, notificationService, realtime = null, workspaceRepository = undefined } = {}) {
  const router = express.Router();
  const controller = createTaskController(taskService || createTaskService({ notificationService, realtime }));
  const loadMembership = createWorkspaceMembershipLoader(workspaceRepository || require('../models/workspaceModel').createWorkspaceRepository());
  router.use(authenticateToken);
  const protect = (validation, ...handlers) => [validation, handleValidationErrors, loadMembership, ...handlers];
  router.get('/:workspaceId/projects/:projectId/tasks', ...protect(validators.listValidators, controller.list));
  router.post('/:workspaceId/projects/:projectId/tasks', ...protect(validators.createValidators, controller.create));
  router.get('/:workspaceId/projects/:projectId/tasks/:taskId', ...protect(validators.detailValidators, controller.details));
  router.patch('/:workspaceId/projects/:projectId/tasks/:taskId', ...protect(validators.updateValidators, controller.update));
  router.delete('/:workspaceId/projects/:projectId/tasks/:taskId', ...protect(validators.detailValidators, controller.remove));
  router.get('/:workspaceId/projects/:projectId/tasks/:taskId/comments', ...protect(validators.commentValidators, controller.comments));
  router.post('/:workspaceId/projects/:projectId/tasks/:taskId/comments', ...protect(validators.commentValidators, controller.addComment));
  router.get('/:workspaceId/projects/:projectId/tasks/:taskId/attachments', ...protect(validators.attachmentValidators, controller.attachments));
  router.post('/:workspaceId/projects/:projectId/tasks/:taskId/attachments', ...protect(validators.attachmentValidators, uploadMiddleware, controller.addAttachment));
  router.delete('/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId', ...protect(validators.attachmentDetailValidators, controller.removeAttachment));
  router.get('/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId/download', ...protect(validators.attachmentDetailValidators, controller.downloadAttachment));
  return router;
}

module.exports = { createTaskRouter };
