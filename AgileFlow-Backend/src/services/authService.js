const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { createAuthRepository } = require('../models/authModel');
const { createEmailService } = require('./emailService');
const { AppError } = require('../utils/appError');
const { normalizeEmail, createCode, hashCode, addMinutes, publicUser } = require('../utils/authUtils');

const DUMMY_PASSWORD_HASH = bcrypt.hashSync('invalid-login-password', 10);

function isDuplicateError(error) {
  return error && (error.code === 'ER_DUP_ENTRY' || error.code === 'SQLITE_CONSTRAINT_UNIQUE');
}

const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 5;

// One answer for a wrong, expired, used, blocked or unknown code, so it gives nothing away.
const invalidCode = () => new AppError(400, 'This code is wrong or has expired. Check it, or ask for a new one.', 'INVALID_CODE');

function createAuthService({ repository = createAuthRepository(), emailService = createEmailService(), clock = () => new Date() } = {}) {
  function ensureEmailDeliveryAvailable() {
    if (typeof emailService.isAvailable === 'function' && !emailService.isAvailable()) {
      throw new AppError(503, 'Email delivery is not configured', 'EMAIL_UNAVAILABLE');
    }
  }

  async function issueCode(tx, kind, userId) {
    const expiresAt = addMinutes(clock(), env.auth.codeTtlMinutes);
    for (let retries = 3; ; retries -= 1) {
      const code = createCode();
      try {
        const codeId = await tx.createCode(kind, { userId, codeHash: hashCode(kind, userId, code, env.jwt.secret), expiresAt });
        return { codeId, code, expiresAt };
      } catch (error) {
        // This user already had the same six digits once: draw again.
        if (!isDuplicateError(error) || !retries) throw error;
      }
    }
  }

  // Returns null when a code was sent less than a minute ago, or too often this hour.
  function reissueCode(kind, userId) {
    return repository.transaction(async (tx) => {
      await tx.lockUser(userId);
      const { lastMinute, lastHour } = await tx.countRecentCodes(kind, userId);
      return lastMinute || lastHour >= MAX_CODES_PER_HOUR ? null : issueCode(tx, kind, userId);
    });
  }

  // A code that never left is removed, so the person can ask again at once.
  async function deliver(kind, email, { codeId, code, expiresAt }) {
    try {
      await (kind === 'reset' ? emailService.sendPasswordResetEmail : emailService.sendVerificationEmail)({ email, code, expiresAt });
    } catch (error) {
      console.error(`Email could not be sent: ${error.message}`);
      await repository.transaction((tx) => tx.deleteCode(kind, codeId));
      throw new AppError(503, 'The email could not be sent. Try again in a moment.', 'EMAIL_NOT_SENT');
    }
  }

  // The failed attempt must be saved, so the error is thrown after the transaction and not inside it.
  async function useCode(kind, { email, code }, consume) {
    const user = await repository.findUserByEmail(normalizeEmail(email));
    if (!user) throw invalidCode();
    const now = clock();
    const accepted = await repository.transaction(async (tx) => {
      await tx.lockUser(user.id);
      const record = await tx.findLatestCode(kind, user.id);
      if (!record || record.consumed_at || record.attempts >= MAX_ATTEMPTS || new Date(record.expires_at) <= now) return false;
      const expected = Buffer.from(record.token_hash);
      const received = Buffer.from(hashCode(kind, user.id, code, env.jwt.secret));
      if (!crypto.timingSafeEqual(expected, received)) {
        await tx.countAttempt(kind, record.id);
        return false;
      }
      await consume(tx, { userId: user.id, codeId: record.id, now });
      return true;
    });
    if (!accepted) throw invalidCode();
  }

  async function register({ fullName, email, password }) {
    const normalizedEmail = normalizeEmail(email);
    if (await repository.findUserByEmail(normalizedEmail)) {
      throw new AppError(409, 'An account with that email already exists', 'EMAIL_IN_USE');
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    let userId;
    let issued;
    ensureEmailDeliveryAvailable();

    try {
      userId = await repository.transaction(async (tx) => {
        const createdId = await tx.createUser({ fullName: fullName.trim(), email: normalizedEmail, passwordHash });
        issued = await issueCode(tx, 'verification', createdId);
        return createdId;
      });
    } catch (error) {
      if (isDuplicateError(error)) {
        throw new AppError(409, 'An account with that email already exists', 'EMAIL_IN_USE');
      }
      throw error;
    }

    // The account exists from here on, so a failed email is reported without failing the registration.
    const emailSent = await deliver('verification', normalizedEmail, issued).then(() => true, () => false);
    return {
      userId: Number(userId),
      email: normalizedEmail,
      emailSent,
      message: emailSent ? 'Registration successful. Verify your email before logging in.' : 'Your account is created, but the code could not be sent. Ask for a new one.'
    };
  }

  async function verifyEmail({ email, code }) {
    await useCode('verification', { email, code }, (tx, { userId, codeId, now }) => tx.markEmailVerified({ verificationId: codeId, userId, verifiedAt: now }));
    return { message: 'Email verified successfully. You may now log in.' };
  }

  async function resendVerification({ email }) {
    const user = await repository.findUserByEmail(normalizeEmail(email));
    if (user && !user.is_email_verified) {
      ensureEmailDeliveryAvailable();
      const issued = await reissueCode('verification', user.id);
      if (issued) await deliver('verification', user.email, issued);
    }
    return { message: `If this account still needs verification, a code is on its way. You can ask for ${MAX_CODES_PER_HOUR} codes an hour.` };
  }

  async function login({ email, password }) {
    const user = await repository.findUserByEmail(normalizeEmail(email));
    if (!user || !(await bcrypt.compare(password, user ? user.password_hash : DUMMY_PASSWORD_HASH))) {
      throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }
    if (!user.is_email_verified) throw new AppError(403, 'Email verification is required before login', 'EMAIL_NOT_VERIFIED');
    const token = jwt.sign({ userId: Number(user.id) }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
    return { token, user: publicUser(user) };
  }

  async function forgotPassword({ email }) {
    const user = await repository.findUserByEmail(normalizeEmail(email));
    if (user) {
      ensureEmailDeliveryAvailable();
      const issued = await reissueCode('reset', user.id);
      if (issued) await deliver('reset', user.email, issued);
    }
    return { message: `If an account exists for that email, a code is on its way. You can ask for ${MAX_CODES_PER_HOUR} codes an hour.` };
  }

  async function resetPassword({ email, code, password }) {
    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    await useCode('reset', { email, code }, (tx, { userId, codeId, now }) => tx.updatePasswordAndConsumeReset({ userId, resetId: codeId, passwordHash, usedAt: now }));
    return { message: 'Password reset successfully. You may now log in.' };
  }

  return { register, verifyEmail, resendVerification, login, forgotPassword, resetPassword };
}

module.exports = { createAuthService };
