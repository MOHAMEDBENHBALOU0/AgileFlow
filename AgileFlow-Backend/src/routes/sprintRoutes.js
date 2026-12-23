const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { createWorkspaceMembershipLoader } = require('../middleware/workspaceMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { createSprintService } = require('../services/sprintService');
const { createSprintController } = require('../controllers/sprintController');
const validators = require('../validators/sprintValidators');

function createSprintRouter({ sprintService = createSprintService(), workspaceRepository = undefined } = {}) {
  const router = express.Router();
  const controller = createSprintController(sprintService);
  const loadMembership = createWorkspaceMembershipLoader(workspaceRepository || require('../models/workspaceModel').createWorkspaceRepository());
  router.use(authenticateToken);
  const protect = (validation, handler) => [validation, handleValidationErrors, loadMembership, handler];
  router.get('/:workspaceId/projects/:projectId/statistics', ...protect(validators.statistics, controller.statistics));
  router.get('/:workspaceId/projects/:projectId/sprints', ...protect(validators.list, controller.list));
  router.post('/:workspaceId/projects/:projectId/sprints', ...protect(validators.create, controller.create));
  router.get('/:workspaceId/projects/:projectId/sprints/:sprintId', ...protect(validators.detail, controller.details));
  router.patch('/:workspaceId/projects/:projectId/sprints/:sprintId', ...protect(validators.update, controller.update));
  router.delete('/:workspaceId/projects/:projectId/sprints/:sprintId', ...protect(validators.detail, controller.remove));
  router.get('/:workspaceId/projects/:projectId/sprints/:sprintId/tasks', ...protect(validators.detail, controller.tasks));
  router.post('/:workspaceId/projects/:projectId/sprints/:sprintId/tasks/:taskId', ...protect(validators.task, controller.addTask));
  router.delete('/:workspaceId/projects/:projectId/sprints/:sprintId/tasks/:taskId', ...protect(validators.task, controller.removeTask));
  router.get('/:workspaceId/projects/:projectId/sprints/:sprintId/board', ...protect(validators.detail, controller.board));
  router.get('/:workspaceId/projects/:projectId/sprints/:sprintId/review', ...protect(validators.detail, controller.review));
  router.patch('/:workspaceId/projects/:projectId/sprints/:sprintId/retrospective', ...protect(validators.retrospective, controller.retrospective));
  return router;
}

module.exports = { createSprintRouter };
