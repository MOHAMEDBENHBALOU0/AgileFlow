const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const { param, query, body } = require('express-validator');
const { createNotificationService } = require('../services/notificationService');
const { createNotificationController } = require('../controllers/notificationController');

function createNotificationRouter({ notificationService = createNotificationService() } = {}) {
  const router = express.Router(); const controller = createNotificationController(notificationService);
  router.use(authenticateToken);
  router.get('/', [query('limit').optional().isInt({ min: 1, max: 100 }), query('before').optional().isInt({ min: 1 }), query('unread').optional().isBoolean(), query('type').optional().isString().isLength({ min: 1, max: 50 })], handleValidationErrors, controller.list);
  router.get('/unread-count', controller.unreadCount);
  router.patch('/read-all', controller.markAllRead);
  router.patch('/:notificationId/read', [param('notificationId').isInt({ min: 1 })], handleValidationErrors, controller.markRead);
  router.get('/preferences', controller.preferences);
  router.patch('/preferences', [body('taskAssignments').optional().isBoolean(), body('comments').optional().isBoolean(), body('joinRequests').optional().isBoolean(), body('taskStatusChanges').optional().isBoolean(), body('chatMessages').optional().isBoolean()], handleValidationErrors, controller.updatePreferences);
  router.post('/push-tokens', [body('token').isString().trim().isLength({ min: 1, max: 255 }), body('platform').optional().isIn(['android', 'ios', 'web'])], handleValidationErrors, controller.registerPushToken);
  router.delete('/push-tokens', [body('token').isString().trim().isLength({ min: 1, max: 255 })], handleValidationErrors, controller.unregisterPushToken);
  return router;
}
module.exports = { createNotificationRouter };
