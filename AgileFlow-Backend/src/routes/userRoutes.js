const express = require('express');
const { authenticateToken } = require('../middleware/authMiddleware');
const { imageUploadMiddleware } = require('../config/imageUpload');
const { createUserService } = require('../services/userService');
const { createUserController } = require('../controllers/userController');

function createUserRouter({ userService = createUserService() } = {}) {
  const router = express.Router();
  const controller = createUserController(userService);
  router.use(authenticateToken);
  router.get('/me', controller.me);
  router.post('/me/avatar', imageUploadMiddleware, controller.uploadAvatar);
  return router;
}

module.exports = { createUserRouter };
