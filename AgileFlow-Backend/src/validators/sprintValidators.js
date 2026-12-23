const { body, param, query } = require('express-validator');
const workspaceId = param('workspaceId').isInt({ min: 1 }).withMessage('workspaceId must be a positive integer');
const projectId = param('projectId').isInt({ min: 1 }).withMessage('projectId must be a positive integer');
const sprintId = param('sprintId').isInt({ min: 1 }).withMessage('sprintId must be a positive integer');
const taskId = param('taskId').isInt({ min: 1 }).withMessage('taskId must be a positive integer');
const date = (field, required = false) => { const validator = body(field); return (required ? validator.exists({ checkNull: true }) : validator.optional({ nullable: true })).isString().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage(`${field} must use YYYY-MM-DD format`); };
const scope = [workspaceId, projectId];
const fields = [body('name').optional().isString().trim().isLength({ min: 1, max: 180 }).withMessage('name must be 1 to 180 characters'), body('goal').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('goal is too long'), date('start_date'), date('end_date'), body('duration_weeks').optional().isInt({ min: 1, max: 4 }).withMessage('duration_weeks must be from 1 to 4'), body('status').optional().isIn(['Planned', 'Active', 'Completed']).withMessage('invalid status')];
module.exports = {
  list: scope,
  statistics: [...scope, query('sprintId').optional().isInt({ min: 1 }).withMessage('sprintId must be a positive integer')],
  detail: [...scope, sprintId],
  create: [...scope, body('name').exists().isString().trim().isLength({ min: 1, max: 180 }).withMessage('name is required'), body('goal').optional({ nullable: true }).isString().isLength({ max: 5000 }).withMessage('goal is too long'), date('start_date', true), date('end_date', true), body('duration_weeks').exists().isInt({ min: 1, max: 4 }).withMessage('duration_weeks must be from 1 to 4'), body('status').optional().isIn(['Planned', 'Active', 'Completed']).withMessage('invalid status')],
  update: [...scope, sprintId, ...fields],
  task: [...scope, sprintId, taskId],
  retrospective: [...scope, sprintId, body('retrospective_note').optional({ nullable: true }).isString().isLength({ max: 10000 }).withMessage('retrospective_note is too long')]
};
