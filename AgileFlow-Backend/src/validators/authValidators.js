const { body } = require('express-validator');

const emailValidator = body('email')
  .isString().withMessage('Email is required')
  .bail().isEmail().withMessage('A valid email is required')
  .bail().normalizeEmail();

const passwordValidator = body('password')
  .isString().withMessage('Password is required')
  .bail().isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters')
  .bail().matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
  .bail().matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
  .bail().matches(/[0-9]/).withMessage('Password must contain a number');

const confirmPasswordValidator = body('confirmPassword')
  .isString().withMessage('Password confirmation is required')
  .bail().custom((value, { req }) => value === req.body.password).withMessage('Passwords do not match');

const fullNameValidator = body('fullName')
  .isString().withMessage('Full name is required')
  .bail().trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2 to 120 characters');

const codeValidator = body('code')
  .isString().withMessage('Code is required')
  .bail().matches(/^[0-9]{6}$/).withMessage('The code has 6 digits');

const registerValidators = [fullNameValidator, emailValidator, passwordValidator, confirmPasswordValidator];
const loginValidators = [emailValidator, body('password').isString().withMessage('Password is required').isLength({ min: 1, max: 72 })];
const emailOnlyValidators = [emailValidator];
const verifyEmailValidators = [emailValidator, codeValidator];
const resetPasswordValidators = [emailValidator, codeValidator, passwordValidator, confirmPasswordValidator];

module.exports = {
  emailValidator,
  passwordValidator,
  registerValidators,
  loginValidators,
  emailOnlyValidators,
  verifyEmailValidators,
  resetPasswordValidators
};
