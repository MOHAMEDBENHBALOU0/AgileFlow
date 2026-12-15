const { pool } = require('../config/db');

async function findUserByEmail(email) {
  const [rows] = await pool.execute(
    'SELECT id, full_name, email, password_hash, is_email_verified FROM users WHERE email = ?',
    [email]
  );
  return rows[0] || null;
}

async function createUser({ fullName, email, passwordHash }) {
  const [result] = await pool.execute(
    'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
    [fullName, email, passwordHash]
  );
  return result.insertId;
}

module.exports = { findUserByEmail, createUser };
