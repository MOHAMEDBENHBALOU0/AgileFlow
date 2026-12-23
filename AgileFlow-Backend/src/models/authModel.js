const { pool } = require('../config/db');

const CODE_TABLES = {
  verification: { table: 'email_verifications', consumedAt: 'verified_at' },
  reset: { table: 'password_resets', consumedAt: 'used_at' }
};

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

      // Requests and attempts for one account run one after the other.
      async lockUser(userId) {
        await executor.execute('SELECT id FROM users WHERE id = ? FOR UPDATE', [userId]);
      },

      async createCode(kind, { userId, codeHash, expiresAt }) {
        const [result] = await executor.execute(
          `INSERT INTO ${CODE_TABLES[kind].table} (user_id, token_hash, expires_at) VALUES (?, ?, ?)`,
          [userId, codeHash, expiresAt]
        );
        return result.insertId;
      },

      async deleteCode(kind, codeId) {
        await executor.execute(`DELETE FROM ${CODE_TABLES[kind].table} WHERE id = ?`, [codeId]);
      },

      async countRecentCodes(kind, userId) {
        const [rows] = await executor.execute(
          `SELECT COUNT(*) AS last_hour, COALESCE(SUM(created_at > CURRENT_TIMESTAMP - INTERVAL 1 MINUTE), 0) AS last_minute
           FROM ${CODE_TABLES[kind].table} WHERE user_id = ? AND created_at > CURRENT_TIMESTAMP - INTERVAL 1 HOUR`,
          [userId]
        );
        return { lastHour: Number(rows[0].last_hour), lastMinute: Number(rows[0].last_minute) };
      },

      // Only the newest code counts: asking for another one cancels the previous.
      async findLatestCode(kind, userId) {
        const { table, consumedAt } = CODE_TABLES[kind];
        const [rows] = await executor.execute(
          `SELECT id, token_hash, expires_at, attempts, ${consumedAt} AS consumed_at FROM ${table} WHERE user_id = ? ORDER BY id DESC LIMIT 1 FOR UPDATE`,
          [userId]
        );
        return rows[0] || null;
      },

      async countAttempt(kind, codeId) {
        await executor.execute(`UPDATE ${CODE_TABLES[kind].table} SET attempts = attempts + 1 WHERE id = ?`, [codeId]);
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
