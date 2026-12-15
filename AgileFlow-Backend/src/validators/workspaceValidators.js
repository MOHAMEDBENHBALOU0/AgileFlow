const { body, param } = require('express-validator');

const workspaceIdValidator = param('workspaceId').isInt({ min: 1 }).withMessage('workspaceId must be a positive integer');
const memberIdValidator = param('memberId').isInt({ min: 1 }).withMessage('memberId must be a positive integer');
const joinCodeIdValidator = param('joinCodeId').isInt({ min: 1 }).withMessage('joinCodeId must be a positive integer');
const requestIdValidator = param('requestId').isInt({ min: 1 }).withMessage('requestId must be a positive integer');
const workspaceNameValidator = body('name').isString().trim().isLength({ min: 2, max: 160 }).withMessage('name must be 2 to 160 characters');
const descriptionValidator = body('description').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('description is too long');
const imageValidator = body('imageUrl').optional({ nullable: true }).isString().isLength({ max: 2048 }).withMessage('imageUrl is too long');
const expiresAtValidator = body('expiresAt').optional({ nullable: true }).isISO8601().withMessage('expiresAt must be a valid date');
const maxUsesValidator = body('maxUses').isInt({ min: 1, max: 1000000 }).withMessage('maxUses must be between 1 and 1000000');
const activeValidator = body('isActive').optional().isBoolean().withMessage('isActive must be boolean');

const createWorkspaceValidators = [workspaceNameValidator, descriptionValidator, imageValidator];
const updateWorkspaceValidators = [body('name').optional().isString().trim().isLength({ min: 2, max: 160 }).withMessage('name must be 2 to 160 characters'), imageValidator];
const memberRoleValidators = [memberIdValidator, body('role').isIn(['Admin', 'Member']).withMessage('role must be Admin or Member')];
const createJoinCodeValidators = [workspaceIdValidator, maxUsesValidator, expiresAtValidator];
const updateJoinCodeValidators = [workspaceIdValidator, joinCodeIdValidator, body('maxUses').optional().isInt({ min: 1, max: 1000000 }).withMessage('maxUses must be between 1 and 1000000'), expiresAtValidator, activeValidator];
const joinCodeActionValidators = [workspaceIdValidator, joinCodeIdValidator];
const submitJoinRequestValidators = [body('joinCode').isString().isLength({ min: 6, max: 128 }).withMessage('joinCode is required')];
const joinRequestDecisionValidators = [workspaceIdValidator, requestIdValidator, body('decision').isIn(['Approved', 'Rejected']).withMessage('decision must be Approved or Rejected')];
const transferValidators = [workspaceIdValidator, body('newOwnerId').isInt({ min: 1 }).withMessage('newOwnerId must be a positive integer')];

module.exports = {
  workspaceIdValidator,
  memberIdValidator,
  createWorkspaceValidators,
  updateWorkspaceValidators,
  memberRoleValidators,
  createJoinCodeValidators,
  updateJoinCodeValidators,
  joinCodeActionValidators,
  submitJoinRequestValidators,
  joinRequestDecisionValidators,
  transferValidators
};
