const { validationResult } = require('express-validator');

function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(422).json({ error: 'Validation failed', fields: result.array().map(({ path, msg }) => ({ path, message: msg })) });
  }
  return next();
}

module.exports = { handleValidationErrors };
