const { body, param } = require('express-validator');

const workspaceIdValidator = param('workspaceId').isInt({ min: 1 }).withMessage('workspaceId must be a positive integer');
const projectIdValidator = param('projectId').isInt({ min: 1 }).withMessage('projectId must be a positive integer');
const dateValidator = (field, required = false) => {
  const validator = body(field);
  return (required ? validator.exists({ checkNull: true }) : validator.optional({ nullable: true }))
    .isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage(`${field} must use YYYY-MM-DD format`);
};
const common = [
  body('name').optional().isString().trim().isLength({ min: 1, max: 180 }).withMessage('name must be 1 to 180 characters'),
  body('description').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('description is too long'),
  body('image').optional({ nullable: true }).isString().isLength({ max: 2048 }).withMessage('image is too long'),
  dateValidator('start_date'), dateValidator('deadline'),
  body('status').optional().isIn(['active', 'completed', 'on_hold']).withMessage('invalid status'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('invalid priority')
];

module.exports = {
  createProjectValidators: [workspaceIdValidator, body('name').exists().isString().trim().isLength({ min: 1, max: 180 }).withMessage('name is required and must be 1 to 180 characters'), dateValidator('start_date', true), ...common.slice(1)],
  updateProjectValidators: [workspaceIdValidator, projectIdValidator, ...common],
  projectIdValidators: [workspaceIdValidator, projectIdValidator],
  workspaceIdValidator
};
