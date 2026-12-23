const { pool } = require('../config/db');
const { fileReferenceMethods } = require('./fileReferences');

function createUserRepository(database = pool) {
  return {
    ...fileReferenceMethods(database),
    async findUserById(userId) {
      const [rows] = await database.execute(
        'SELECT id, full_name, email, is_email_verified, avatar_url FROM users WHERE id = ?',
        [userId]
      );
      return rows[0] || null;
    },

    async updateAvatar(userId, avatarUrl) {
      const [result] = await database.execute('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, userId]);
      return result.affectedRows;
    }
  };
}

module.exports = { createUserRepository };
