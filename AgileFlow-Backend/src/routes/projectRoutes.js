const express = require('express');
const { authenticateToken, requireWorkspaceRole } = require('../middleware/authMiddleware');
const { createWorkspaceMembershipLoader } = require('../middleware/workspaceMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { createProjectService } = require('../services/projectService');
const { createProjectController } = require('../controllers/projectController');
const validators = require('../validators/projectValidators');
const { imageUploadMiddleware } = require('../config/imageUpload');

function createProjectRouter({ projectService = createProjectService(), workspaceRepository = undefined } = {}) {
  const router = express.Router();
  const controller = createProjectController(projectService);
  const loadMembership = createWorkspaceMembershipLoader(workspaceRepository || require('../models/workspaceModel').createWorkspaceRepository());
  router.use(authenticateToken);
  router.post('/:workspaceId/projects', validators.createProjectValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.create);
  router.get('/:workspaceId/projects', validators.workspaceIdValidator, handleValidationErrors, loadMembership, controller.list);
  router.get('/:workspaceId/projects/:projectId', validators.projectIdValidators, handleValidationErrors, loadMembership, controller.details);
  router.patch('/:workspaceId/projects/:projectId', validators.updateProjectValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.update);
  router.post('/:workspaceId/projects/:projectId/image', validators.projectIdValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), imageUploadMiddleware, controller.uploadImage);
  return router;
}

module.exports = { createProjectRouter };
