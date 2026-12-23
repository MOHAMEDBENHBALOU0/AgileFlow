const express = require('express');
const { authenticateToken, requireWorkspaceRole } = require('../middleware/authMiddleware');
const { createWorkspaceMembershipLoader } = require('../middleware/workspaceMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { createWorkspaceService } = require('../services/workspaceService');
const { createWorkspaceRepository } = require('../models/workspaceModel');
const { createWorkspaceController } = require('../controllers/workspaceController');
const validators = require('../validators/workspaceValidators');
const { imageUploadMiddleware } = require('../config/imageUpload');

function createWorkspaceRouter({ workspaceService, notificationService, workspaceRealtime = null, workspaceRepository = createWorkspaceRepository() } = {}) {
  const router = express.Router();
  const controller = createWorkspaceController(workspaceService || createWorkspaceService({ notificationService, realtime: workspaceRealtime }));
  const loadMembership = createWorkspaceMembershipLoader(workspaceRepository);

  router.use(authenticateToken);
  router.post('/', validators.createWorkspaceValidators, handleValidationErrors, controller.create);
  router.get('/', controller.list);
  router.post('/join-requests', validators.submitJoinRequestValidators, handleValidationErrors, controller.submitJoinRequest);

  router.get('/:workspaceId', validators.workspaceIdValidator, handleValidationErrors, loadMembership, controller.details);
  router.patch('/:workspaceId', validators.updateWorkspaceValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.update);
  router.post('/:workspaceId/image', validators.workspaceIdValidator, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), imageUploadMiddleware, controller.uploadImage);
  router.get('/:workspaceId/members', validators.workspaceIdValidator, handleValidationErrors, loadMembership, controller.members);
  router.patch('/:workspaceId/members/:memberId/role', validators.memberRoleValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner'), controller.updateMemberRole);
  router.delete('/:workspaceId/members/:memberId', [validators.workspaceIdValidator, validators.memberIdValidator], handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.removeMember);
  router.post('/:workspaceId/leave', validators.workspaceIdValidator, handleValidationErrors, loadMembership, controller.leave);
  router.post('/:workspaceId/transfer-ownership', validators.transferValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner'), controller.transferOwnership);
  router.delete('/:workspaceId', validators.workspaceIdValidator, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.deleteWorkspace);

  router.post('/:workspaceId/join-codes', validators.createJoinCodeValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.createJoinCode);
  router.get('/:workspaceId/join-codes', validators.workspaceIdValidator, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.listJoinCodes);
  router.patch('/:workspaceId/join-codes/:joinCodeId', validators.updateJoinCodeValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.updateJoinCode);
  router.post('/:workspaceId/join-codes/:joinCodeId/deactivate', validators.joinCodeActionValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.deactivateJoinCode);
  router.post('/:workspaceId/join-codes/:joinCodeId/renew', validators.joinCodeActionValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.renewJoinCode);

  router.get('/:workspaceId/join-requests', validators.workspaceIdValidator, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.listJoinRequests);
  router.post('/:workspaceId/join-requests/:requestId/decision', validators.joinRequestDecisionValidators, handleValidationErrors, loadMembership, requireWorkspaceRole('Owner', 'Admin'), controller.decideJoinRequest);

  return router;
}

module.exports = { createWorkspaceRouter };
