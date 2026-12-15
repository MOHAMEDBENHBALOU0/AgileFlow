const nodemailer = require('nodemailer');
const { env } = require('../config/env');

function createEmailService({ config = env, logger = console } = {}) {
  const smtpConfigured = Boolean(config.smtp.host && config.smtp.user && config.smtp.password && config.smtp.from);
  const transporter = config.auth.emailDeliveryMode === 'smtp' && smtpConfigured
    ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.password }
    })
    : null;

  async function send(kind, { email, fullName, token, expiresAt }) {
    const subject = kind === 'verification' ? 'Verify your AgileFlow email' : 'Reset your AgileFlow password';
    const action = kind === 'verification' ? 'verify-email' : 'reset-password';
    const text = `AgileFlow ${action} token: ${token}. It expires at ${expiresAt.toISOString()}.`;

    if (transporter) {
      await transporter.sendMail({ from: config.smtp.from, to: email, subject, text });
      return;
    }

    if (config.nodeEnv === 'production' || !config.auth.devAuthEmails) {
      throw new Error('Email delivery is not configured');
    }

    logger.info(`[development email] ${kind} recipient=${email} name=${fullName || ''} token=${token}`);
  }

  return {
    isAvailable: () => Boolean(transporter || (config.nodeEnv !== 'production' && config.auth.devAuthEmails)),
    sendVerificationEmail: (details) => send('verification', details),
    sendPasswordResetEmail: (details) => send('reset', details)
  };
}

module.exports = { createEmailService };
