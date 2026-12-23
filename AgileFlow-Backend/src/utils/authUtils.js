const crypto = require('crypto');

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function createToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function publicUser(user) {
  return {
    id: Number(user.id),
    fullName: user.full_name,
    email: user.email,
    avatarUrl: user.avatar_url || null,
    isEmailVerified: Boolean(user.is_email_verified)
  };
}

module.exports = { normalizeEmail, createToken, hashToken, addMinutes, publicUser };
