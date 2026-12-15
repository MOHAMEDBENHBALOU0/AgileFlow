const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { createAuthRepository } = require('../models/authModel');
const { createEmailService } = require('./emailService');
const { AppError } = require('../utils/appError');
const { normalizeEmail, createToken, hashToken, addMinutes, publicUser } = require('../utils/authUtils');

const DUMMY_PASSWORD_HASH = bcrypt.hashSync('invalid-login-password', 10);

function isDuplicateError(error) {
  return error && (error.code === 'ER_DUP_ENTRY' || error.code === 'SQLITE_CONSTRAINT_UNIQUE');
}

function assertNotExpired(expiresAt, message, now = new Date()) {
  if (!expiresAt || new Date(expiresAt).getTime() <= new Date(now).getTime()) {
    throw new AppError(400, message, 'TOKEN_EXPIRED');
  }
}

function createAuthService({ repository = createAuthRepository(), emailService = createEmailService(), clock = () => new Date() } = {}) {
  function ensureEmailDeliveryAvailable() {
    if (typeof emailService.isAvailable === 'function' && !emailService.isAvailable()) {
      throw new AppError(503, 'Email delivery is not configured', 'EMAIL_UNAVAILABLE');
    }
  }

  async function register({ fullName, email, password }) {
    const normalizedEmail = normalizeEmail(email);
    if (await repository.findUserByEmail(normalizedEmail)) {
      throw new AppError(409, 'An account with that email already exists', 'EMAIL_IN_USE');
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    const token = createToken();
    const expiresAt = addMinutes(clock(), env.auth.verificationTokenTtlMinutes);
    let userId;
    ensureEmailDeliveryAvailable();

    try {
      userId = await repository.transaction(async (tx) => {
        const createdId = await tx.createUser({ fullName: fullName.trim(), email: normalizedEmail, passwordHash });
        await tx.createEmailVerification({ userId: createdId, tokenHash: hashToken(token), expiresAt });
        return createdId;
      });
    } catch (error) {
      if (isDuplicateError(error)) {
        throw new AppError(409, 'An account with that email already exists', 'EMAIL_IN_USE');
      }
      throw error;
    }

    await emailService.sendVerificationEmail({ email: normalizedEmail, fullName: fullName.trim(), token, expiresAt });
    return { userId: Number(userId), email: normalizedEmail, message: 'Registration successful. Verify your email before logging in.' };
  }

  async function verifyEmail({ token }) {
    const now = clock();
    await repository.transaction(async (tx) => {
      const record = await tx.findVerificationByHashForUpdate(hashToken(token));
      if (!record || record.verified_at) throw new AppError(400, 'Invalid or already used verification token', 'INVALID_VERIFICATION_TOKEN');
      assertNotExpired(record.expires_at, 'Verification token has expired', now);
      await tx.markEmailVerified({ verificationId: record.id, userId: record.user_id, verifiedAt: now });
    });
    return { message: 'Email verified successfully. You may now log in.' };
  }

  async function resendVerification({ email }) {
    const normalizedEmail = normalizeEmail(email);
    const user = await repository.findUserByEmail(normalizedEmail);
    if (user && !user.is_email_verified) {
      ensureEmailDeliveryAvailable();
      const token = createToken();
      const expiresAt = addMinutes(clock(), env.auth.verificationTokenTtlMinutes);
      await repository.transaction((tx) => tx.createEmailVerification({ userId: user.id, tokenHash: hashToken(token), expiresAt }));
      await emailService.sendVerificationEmail({ email: user.email, fullName: user.full_name, token, expiresAt });
    }
    return { message: 'If the account exists and is unverified, a verification email has been sent.' };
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
    const normalizedEmail = normalizeEmail(email);
    const user = await repository.findUserByEmail(normalizedEmail);
    if (user) {
      ensureEmailDeliveryAvailable();
      const token = createToken();
      const expiresAt = addMinutes(clock(), env.auth.resetTokenTtlMinutes);
      await repository.transaction((tx) => tx.createPasswordReset({ userId: user.id, tokenHash: hashToken(token), expiresAt }));
      await emailService.sendPasswordResetEmail({ email: user.email, fullName: user.full_name, token, expiresAt });
    }
    return { message: 'If an account exists for that email, password reset instructions have been sent.' };
  }

  async function resetPassword({ token, password }) {
    const passwordHash = await bcrypt.hash(password, env.bcryptSaltRounds);
    const now = clock();
    await repository.transaction(async (tx) => {
      const record = await tx.findPasswordResetByHashForUpdate(hashToken(token));
      if (!record || record.used_at) throw new AppError(400, 'Invalid or already used reset token', 'INVALID_RESET_TOKEN');
      assertNotExpired(record.expires_at, 'Reset token has expired', now);
      await tx.updatePasswordAndConsumeReset({ userId: record.user_id, resetId: record.id, passwordHash, usedAt: now });
    });
    return { message: 'Password reset successfully. You may now log in.' };
  }

  return { register, verifyEmail, resendVerification, login, forgotPassword, resetPassword };
}

module.exports = { createAuthService };
