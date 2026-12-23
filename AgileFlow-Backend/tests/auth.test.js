const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const express = require('express');
const { createApp } = require('../src/app');
const { createAuthService } = require('../src/services/authService');
const { authenticateToken } = require('../src/middleware/authMiddleware');
const { resetAuthRateLimit } = require('../src/middleware/authRateLimit');

function createFakeRepository() {
  const state = { users: [], verifications: [], resets: [], nextUser: 1, nextCode: 1, now: () => new Date() };
  const list = (kind) => (kind === 'reset' ? state.resets : state.verifications);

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
          async lockUser() {},
          async createCode(kind, { userId, codeHash, expiresAt }) {
            if (list(kind).some((item) => item.token_hash === codeHash)) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
            list(kind).push({ id: state.nextCode++, user_id: userId, token_hash: codeHash, expires_at: expiresAt, attempts: 0, consumed_at: null, created_at: state.now() });
            return state.nextCode - 1;
          },
          async deleteCode(kind, codeId) { list(kind).splice(list(kind).findIndex((item) => item.id === codeId), 1); },
          async countRecentCodes(kind, userId) {
            const age = (item) => state.now() - item.created_at;
            const own = list(kind).filter((item) => item.user_id === userId);
            return { lastMinute: own.filter((item) => age(item) < 60e3).length, lastHour: own.filter((item) => age(item) < 3600e3).length };
          },
          async findLatestCode(kind, userId) { return list(kind).filter((item) => item.user_id === userId).at(-1) || null; },
          async countAttempt(kind, codeId) { list(kind).find((item) => item.id === codeId).attempts += 1; },
          async markEmailVerified({ verificationId, userId, verifiedAt }) {
            state.users.find((user) => user.id === userId).is_email_verified = true;
            state.verifications.find((item) => item.id === verificationId).consumed_at = verifiedAt;
          },
          async updatePasswordAndConsumeReset({ userId, resetId, passwordHash, usedAt }) {
            state.users.find((user) => user.id === userId).password_hash = passwordHash;
            state.resets.find((item) => item.id === resetId).consumed_at = usedAt;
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
  fake.state.now = () => now;
  const authService = createAuthService({ repository: fake.repository, emailService, clock: () => now });
  return { fake, sent, authService, emailService, setNow: (value) => { now = new Date(value); }, app: createApp({ authService }) };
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

  const { code } = context.sent.verification[0];
  assert.match(code, /^[0-9]{6}$/);
  assert.equal(JSON.stringify([registration.body, context.fake.state.verifications]).includes(code), false, 'the code is only in the email');
  const verification = await request(context.app).post('/api/auth/verify-email').send({ email: 'Alex@Example.com', code });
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

test('rejects expired and reused verification codes', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Expired User', email: 'expired@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  context.setNow('2026-01-01T01:00:00.000Z');
  assert.equal((await request(context.app).post('/api/auth/verify-email').send({ email: 'expired@example.com', code: context.sent.verification[0].code })).status, 400);

  context.setNow('2026-01-01T00:00:00.000Z');
  await request(context.app).post('/api/auth/register').send({ fullName: 'Verified User', email: 'verified@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  const body = { email: 'verified@example.com', code: context.sent.verification[1].code };
  assert.equal((await request(context.app).post('/api/auth/verify-email').send(body)).status, 200);
  assert.equal((await request(context.app).post('/api/auth/verify-email').send(body)).status, 400);
});

test('forgot password is generic and reset codes are single-use and expiring', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Reset User', email: 'reset@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  await request(context.app).post('/api/auth/verify-email').send(context.sent.verification[0]);
  const existing = await request(context.app).post('/api/auth/forgot-password').send({ email: 'reset@example.com' });
  const missing = await request(context.app).post('/api/auth/forgot-password').send({ email: 'none@example.com' });
  assert.equal(existing.status, 200);
  assert.deepEqual(existing.body, missing.body);

  const { email, code } = context.sent.reset[0];
  assert.equal((await request(context.app).post('/api/auth/reset-password').send({ email, code, password: 'NewStrong1', confirmPassword: 'NewStrong1' })).status, 200);
  assert.equal((await request(context.app).post('/api/auth/reset-password').send({ email, code, password: 'NewStrong2', confirmPassword: 'NewStrong2' })).status, 400);
  assert.equal((await request(context.app).post('/api/auth/login').send({ email: 'reset@example.com', password: 'NewStrong1' })).status, 200);
});

test('protects routes without a token and accepts a valid userId JWT', async () => {
  const context = setup();
  await request(context.app).post('/api/auth/register').send({ fullName: 'Protected User', email: 'protected@example.com', password: 'StrongPass1', confirmPassword: 'StrongPass1' });
  await request(context.app).post('/api/auth/verify-email').send(context.sent.verification[0]);
  const login = await request(context.app).post('/api/auth/login').send({ email: 'protected@example.com', password: 'StrongPass1' });
  const protectedApp = express();
  protectedApp.get('/protected', authenticateToken, (req, res) => res.json({ userId: req.user.userId }));
  assert.equal((await request(protectedApp).get('/protected')).status, 401);
  const response = await request(protectedApp).get('/protected').set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(response.status, 200);
  assert.equal(response.body.userId, 1);
});

const person = (name) => ({ fullName: name, email: `${name}@example.com`, password: 'StrongPass1', confirmPassword: 'StrongPass1' });
const post = (context, url, body) => { resetAuthRateLimit(); return request(context.app).post(`/api/auth/${url}`).send(body); };
const other = (code) => String((Number(code) + 1) % 1000000).padStart(6, '0');

test('a code stops working after five wrong attempts and only for its own account', async () => {
  const context = setup();
  await post(context, 'register', person('alex')); await post(context, 'register', person('sam'));
  const [alex, sam] = context.sent.verification;
  for (let index = 0; index < 4; index += 1) assert.equal((await post(context, 'verify-email', { email: alex.email, code: other(alex.code) })).body.code, 'INVALID_CODE');
  if (alex.code !== sam.code) assert.equal((await post(context, 'verify-email', { email: alex.email, code: sam.code })).status, 400, 'the fifth attempt');
  assert.equal((await post(context, 'verify-email', alex)).status, 400, 'the right code comes too late');
  assert.equal((await post(context, 'verify-email', sam)).status, 200);
  assert.equal((await post(context, 'verify-email', { email: 'nobody@example.com', code: '123456' })).body.code, 'INVALID_CODE');
  assert.equal((await post(context, 'verify-email', { email: alex.email, code: '12345' })).status, 422);
});

test('new codes replace old ones, at most one a minute and five an hour', async () => {
  const context = setup();
  await post(context, 'register', person('alex'));
  await post(context, 'verify-email', context.sent.verification[0]);
  const ask = async (time) => { context.setNow(`2026-01-01T${time}Z`); return post(context, 'forgot-password', { email: 'alex@example.com' }); };
  await ask('01:00:00');
  assert.equal((await ask('01:00:30')).status, 200);
  assert.equal(context.sent.reset.length, 1);
  await ask('01:01:30');
  const [first, second] = context.sent.reset;
  const reset = ({ email, code }) => post(context, 'reset-password', { email, code, password: 'NewStrong1', confirmPassword: 'NewStrong1' });
  if (first.code !== second.code) assert.equal((await reset(first)).status, 400);
  assert.equal((await reset(second)).status, 200);
  for (const time of ['01:03:00', '01:05:00', '01:07:00', '01:09:00']) await ask(time);
  assert.equal(context.sent.reset.length, 5);
  await ask('02:10:00');
  assert.equal(context.sent.reset.length, 6);
});

test('a failed email keeps the account and lets the person ask again at once', async () => {
  const context = setup();
  const send = context.emailService.sendVerificationEmail;
  context.emailService.sendVerificationEmail = async () => { throw new Error('refused'); };
  const registration = await post(context, 'register', person('alex'));
  assert.deepEqual([registration.status, registration.body.emailSent], [201, false]);
  assert.equal((await post(context, 'resend-verification', { email: 'alex@example.com' })).body.code, 'EMAIL_NOT_SENT');
  context.emailService.sendVerificationEmail = send;
  assert.equal((await post(context, 'resend-verification', { email: 'alex@example.com' })).status, 200);
  assert.equal((await post(context, 'verify-email', context.sent.verification[0])).status, 200);
});
