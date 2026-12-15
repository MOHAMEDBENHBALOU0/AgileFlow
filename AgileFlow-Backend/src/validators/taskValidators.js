const { body, param } = require('express-validator');

const workspaceIdValidator = param('workspaceId').isInt({ min: 1 }).withMessage('workspaceId must be a positive integer');
const projectIdValidator = param('projectId').isInt({ min: 1 }).withMessage('projectId must be a positive integer');
const taskIdValidator = param('taskId').isInt({ min: 1 }).withMessage('taskId must be a positive integer');
const attachmentIdValidator = param('attachmentId').isInt({ min: 1 }).withMessage('attachmentId must be a positive integer');
const date = (field, required = false) => {
  const value = body(field);
  return (required ? value.exists({ checkNull: true }) : value.optional({ nullable: true })).isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage(`${field} must use YYYY-MM-DD format`);
};
const scope = [workspaceIdValidator, projectIdValidator];
const taskFields = [
  body('title').optional().isString().trim().isLength({ min: 1, max: 240 }).withMessage('title must be 1 to 240 characters'),
  body('description').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('description is too long'),
  body('priority').optional().isIn(['Low', 'Medium', 'High']).withMessage('invalid priority'),
  body('status').optional().isIn(['To Do', 'In Progress', 'In Review', 'Done']).withMessage('invalid status'),
  body('assignee_id').optional().isInt({ min: 1 }).withMessage('assignee_id must be a positive integer'),
  date('start_date'), date('deadline')
];

module.exports = {
  listValidators: scope,
  detailValidators: [...scope, taskIdValidator],
  createValidators: [...scope, body('title').exists().isString().trim().isLength({ min: 1, max: 240 }).withMessage('title is required and must be 1 to 240 characters'), body('assignee_id').exists().isInt({ min: 1 }).withMessage('assignee_id is required'), date('start_date', true), ...taskFields.slice(1)],
  updateValidators: [...scope, taskIdValidator, ...taskFields],
  commentValidators: [...scope, taskIdValidator],
  attachmentValidators: [...scope, taskIdValidator],
  attachmentDetailValidators: [...scope, taskIdValidator, attachmentIdValidator]
};
