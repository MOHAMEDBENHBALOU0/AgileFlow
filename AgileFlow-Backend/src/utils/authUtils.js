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

// Six digits are easy to type but also to guess: codes only work with an expiry and an attempt limit.
function createCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

// Keyed and tied to one user, so a leaked table cannot be reversed by hashing every possible code.
function hashCode(kind, userId, code, secret) {
  return crypto.createHmac('sha256', secret).update(`${kind}:${Number(userId)}:${code}`).digest('hex');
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

module.exports = { normalizeEmail, createToken, hashToken, createCode, hashCode, addMinutes, publicUser };
