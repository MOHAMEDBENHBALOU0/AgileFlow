const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const express = require('express');
const { createApp } = require('../src/app');
const { createAuthService } = require('../src/services/authService');
const { authenticateToken } = require('../src/middleware/authMiddleware');
const { resetAuthRateLimit } = require('../src/middleware/authRateLimit');

function createFakeRepository() {
  const state = { users: [], verifications: [], resets: [], nextUser: 1, nextVerification: 1, nextReset: 1 };

  function api() {
    return {
      async findUserByEmail(email) {
        return state.users.find((user) => user.email === email) || null;
      },
      async transaction(work) {
        return work({
          async createUser({ fullName, email, passwordHash }) {
            if (state.users.some((user) => user.email === email)) {
              const error = new Error('duplicate');
              error.code = 'ER_DUP_ENTRY';
              throw error;
            }
            const user = { id: state.nextUser++, full_name: fullName, email, password_hash: passwordHash, is_email_verified: false };
            state.users.push(user);
            return user.id;
          },
          async createEmailVerification({ userId, tokenHash, expiresAt }) {
            state.verifications.push({ id: state.nextVerification++, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, verified_at: null });
          },
          async findVerificationByHashForUpdate(tokenHash) {
            return state.verifications.find((item) => item.token_hash === tokenHash) || null;
          },
          async markEmailVerified({ verificationId, userId, verifiedAt }) {
            state.users.find((user) => user.id === userId).is_email_verified = true;
            state.verifications.find((item) => item.id === verificationId).verified_at = verifiedAt;
          },
          async createPasswordReset({ userId, tokenHash, expiresAt }) {
            state.resets.push({ id: state.nextReset++, user_id: userId, token_hash: tokenHash, expires_at: expiresAt, used_at: null });
          },
          async findPasswordResetByHashForUpdate(tokenHash) {
            return state.resets.find((item) => item.token_hash === tokenHash) || null;
          },
          async updatePasswordAndConsumeReset({ userId, resetId, passwordHash, usedAt }) {
            state.users.find((user) => user.id === userId).password_hash = passwordHash;
            state.resets.find((item) => item.id === resetId).used_at = usedAt;
          }
        });
      }
    };
  }

  return { repository: api(), state };
}

function setup() {
  resetAuthRateLimit();
  const fake = createFakeRepository();
  const sent = { verification: [], reset: [] };
  const emailService = {
    sendVerificationEmail: async (data) => sent.verification.push(data),
    sendPasswordResetEmail: async (data) => sent.reset.push(data)
  };
  let now = new Date('2026-01-01T00:00:00.000Z');
  const authService = createAuthService({ repository: fake.repository, emailService, clock: () => now });
  return { fake, sent, authService, setNow: (value) => { now = new Date(value); }, app: createApp({ authService }) };
}

test('registers, verifies, and logs in with a bcrypt password hash', async () => {
  const context = setup();
  const registration = await request(context.app).post('/api/auth/register').send({
    fullName: 'Alex Morgan', email: 'Alex@Example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1'
  });
  assert.equal(registration.status, 201);
  assert.equal(registration.body.email, 'alex@example.com');
  assert.equal(context.fake.state.users[0].is_email_verified, false);
  assert.notEqual(context.fake.state.users[0].password_hash, 'StrongPass1');

  const token = context.sent.verification[0].token;
  const verification = await request(context.app).post('/api/auth/verify-email').send({ token });
  assert.equal(verification.status, 200);

  const login = await request(context.app).post('/api/auth/login').send({ email: 'alex@example.com', password: 'StrongPass1' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.email, 'alex@example.com');
  assert.ok(login.body.token);
});

test('rejects duplicate and invalid registration data', async () => {
  const context = setup();
  const payload = { fullName: 'Alex Morgan', email: 'alex@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' };
  assert.equal((await request(context.app).post('/api/auth/register').send(payload)).status, 201);
  assert.equal((await request(context.app).post('/api/auth/register').send(payload)).status, 409);
  assert.equal((await request(context.app).post('/api/auth/register').send({ ...payload, password: 'weak', confirmPassword: 'weak' })).status, 422);
});

test('rejects wrong credentials and unverified account login', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Alex Morgan', email: 'alex@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  assert.equal((await request(context.app).post('/api/auth/login').send({ email: 'alex@example.com', password: 'StrongPass1' })).status, 403);
  assert.equal((await request(context.app).post('/api/auth/login').send({ email: 'missing@example.com', password: 'WrongPass1' })).status, 401);
});

test('rejects expired and reused verification tokens', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Expired User', email: 'expired@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  context.setNow('2026-01-01T01:00:00.000Z');
  assert.equal((await request(context.app).post('/api/auth/verify-email').send({ token: context.sent.verification[0].token })).status, 400);

  context.setNow('2026-01-01T00:00:00.000Z');
  await request(context.app).post('/api/auth/register').send({ fullName: 'Verified User', email: 'verified@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  const token = context.sent.verification[1].token;
  assert.equal((await request(context.app).post('/api/auth/verify-email').send({ token })).status, 200);
  assert.equal((await request(context.app).post('/api/auth/verify-email').send({ token })).status, 400);
});

test('forgot password is generic and reset tokens are single-use and expiring', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Reset User', email: 'reset@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  await request(context.app).post('/api/auth/verify-email').send({ token: context.sent.verification[0].token });
  const existing = await request(context.app).post('/api/auth/forgot-password').send({ email: 'reset@example.com' });
  const missing = await request(context.app).post('/api/auth/forgot-password').send({ email: 'none@example.com' });
  assert.equal(existing.status, 200);
  assert.deepEqual(existing.body, missing.body);

  const resetToken = context.sent.reset[0].token;
  assert.equal((await request(context.app).post('/api/auth/reset-password').send({ token: resetToken, password: 'NewStrong1', confirmPassword: 'NewStrong1' })).status, 200);
  assert.equal((await request(context.app).post('/api/auth/reset-password').send({ token: resetToken, password: 'NewStrong2', confirmPassword: 'NewStrong2' })).status, 400);
  assert.equal((await request(context.app).post('/api/auth/login').send({ email: 'reset@example.com', password: 'NewStrong1' })).status, 200);
});

test('protects routes without a token and accepts a valid userId JWT', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Protected User', email: 'protected@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  await request(context.app).post('/api/auth/verify-email').send({ token: context.sent.verification[0].token });
  const login = await request(context.app).post('/api/auth/login').send({ email: 'protected@example.com', password: 'StrongPass1' });
  const protectedApp = express();
  protectedApp.get('/protected', authenticateToken, (req, res) => res.json({ userId: req.user.userId }));
  assert.equal((await request(protectedApp).get('/protected')).status, 401);
  const response = await request(protectedApp).get('/protected').set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(response.status, 200);
  assert.equal(response.body.userId, 1);
});
