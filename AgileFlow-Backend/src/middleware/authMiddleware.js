const jwt = require('jsonwebtoken');
const { env } = require('../config/env');

function authenticateToken(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, env.jwt.secret);
    if (!payload.userId) return res.status(401).json({ error: 'Invalid or expired token' });
    req.user = { userId: Number(payload.userId) };
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireWorkspaceRole(...roles) {
  return (req, res, next) => {
    if (!req.workspaceMembership || !roles.includes(req.workspaceMembership.role)) {
      return res.status(403).json({ error: 'Insufficient workspace permissions' });
    }
    return next();
  };
}

module.exports = { authenticateToken, requireWorkspaceRole };
