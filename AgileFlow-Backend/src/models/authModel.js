const { pool } = require('../config/db');

function createAuthRepository(database = pool) {
  function methods(executor) {
    return {
      async findUserByEmail(email) {
        const [rows] = await executor.execute(
          'SELECT id, full_name, email, password_hash, is_email_verified, avatar_url FROM users WHERE email = ?',
          [email]
        );
        return rows[0] || null;
      },

      async createUser({ fullName, email, passwordHash }) {
        const [result] = await executor.execute(
          'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
          [fullName, email, passwordHash]
        );
        return result.insertId;
      },

      async createEmailVerification({ userId, tokenHash, expiresAt }) {
        await executor.execute(
          'INSERT INTO email_verifications (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
          [userId, tokenHash, expiresAt]
        );
      },

      async findVerificationByHashForUpdate(tokenHash) {
        const [rows] = await executor.execute(
          'SELECT id, user_id, expires_at, verified_at FROM email_verifications WHERE token_hash = ? FOR UPDATE',
          [tokenHash]
        );
        return rows[0] || null;
      },

      async markEmailVerified({ verificationId, userId, verifiedAt }) {
        await executor.execute(
          'UPDATE users SET is_email_verified = TRUE WHERE id = ?',
          [userId]
        );
        await executor.execute(
          'UPDATE email_verifications SET verified_at = ? WHERE id = ? AND verified_at IS NULL',
          [verifiedAt, verificationId]
        );
      },

      async createPasswordReset({ userId, tokenHash, expiresAt }) {
        await executor.execute(
          'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
          [userId, tokenHash, expiresAt]
        );
      },

      async findPasswordResetByHashForUpdate(tokenHash) {
        const [rows] = await executor.execute(
          'SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ? FOR UPDATE',
          [tokenHash]
        );
        return rows[0] || null;
      },

      async updatePasswordAndConsumeReset({ userId, resetId, passwordHash, usedAt }) {
        await executor.execute(
          'UPDATE users SET password_hash = ? WHERE id = ?',
          [passwordHash, userId]
        );
        await executor.execute(
          'UPDATE password_resets SET used_at = ? WHERE id = ? AND used_at IS NULL',
          [usedAt, resetId]
        );
      }
    };
  }

  return {
    ...methods(database),
    async transaction(work) {
      const connection = await database.getConnection();
      try {
        await connection.beginTransaction();
        const result = await work(methods(connection));
        await connection.commit();
        return result;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    }
  };
}

module.exports = { createAuthRepository };
