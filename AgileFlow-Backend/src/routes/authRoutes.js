const express = require('express');
const { createAuthService } = require('../services/authService');
const { createAuthController } = require('../controllers/authController');
const { authRateLimit } = require('../middleware/authRateLimit');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const {
  registerValidators,
  loginValidators,
  emailOnlyValidators,
  verifyEmailValidators,
  resetPasswordValidators
} = require('../validators/authValidators');

function createAuthRouter({ authService = createAuthService() } = {}) {
  const router = express.Router();
  const controller = createAuthController(authService);
  const limit = authRateLimit();

  router.post('/register', limit, registerValidators, handleValidationErrors, controller.register);
  router.post('/verify-email', limit, verifyEmailValidators, handleValidationErrors, controller.verifyEmail);
  router.post('/resend-verification', limit, emailOnlyValidators, handleValidationErrors, controller.resendVerification);
  router.post('/login', limit, loginValidators, handleValidationErrors, controller.login);
  router.post('/forgot-password', limit, emailOnlyValidators, handleValidationErrors, controller.forgotPassword);
  router.post('/reset-password', limit, resetPasswordValidators, handleValidationErrors, controller.resetPassword);

  return router;
}

module.exports = { createAuthRouter };
