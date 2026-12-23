const nodemailer = require('nodemailer');
const { env } = require('../config/env');

function createEmailService({ config = env, logger = console } = {}) {
  const smtpConfigured = Boolean(config.smtp.host && config.smtp.user && config.smtp.password && config.smtp.from);
  const transporter = config.auth.emailDeliveryMode === 'smtp' && smtpConfigured
    ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: { user: config.smtp.user, pass: config.smtp.password },
      // The app gives up after 15 seconds, so answer before that.
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000
    })
    : null;

  async function send(kind, { email, code, expiresAt }) {
    const subject = `${code} is your AgileFlow code`; // Plain on purpose: "verify your email" and "reset your password" subjects look like phishing to filters.
    const minutes = Math.max(1, Math.round((expiresAt - Date.now()) / 60000));
    const text = `Your AgileFlow ${kind === 'verification' ? 'verification' : 'password reset'} code is ${code}. It works once, for ${minutes} minutes. If you did not ask for it, ignore this email.`;
    const html = `<div style="font-family:Arial,sans-serif;max-width:440px;margin:0 auto;padding:24px;color:#111827">
  <h1 style="font-size:20px;margin:0 0 12px;color:#4f46e5">AgileFlow</h1>
  <p style="margin:0 0 16px">${kind === 'verification' ? 'Here is the code to finish creating your account:' : 'Here is the code to choose a new password:'}</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:0 0 16px;padding:16px;text-align:center;background:#eef2ff;border-radius:12px">${code}</p>
  <p style="margin:0;font-size:13px;color:#6b7280">It works once, for ${minutes} minutes. If you did not ask for it, ignore this email.</p>
</div>`;

    if (transporter) {
      await transporter.sendMail({ from: config.smtp.from, to: email, subject, text, html });
      return;
    }

    if (config.nodeEnv === 'production' || !config.auth.devAuthEmails) {
      throw new Error('Email delivery is not configured');
    }

    logger.info(`[development email] ${kind} code for ${email}: ${code}`);
  }

  // Said once at startup, so a wrong setting shows before anybody registers.
  async function checkDelivery() {
    if (!transporter) {
      logger.info(config.auth.emailDeliveryMode === 'smtp' ? 'Email: SMTP settings are incomplete, codes are not emailed' : 'Email: console mode, codes are not emailed');
      return false;
    }
    try {
      await transporter.verify();
      logger.info(`Email: connected to ${config.smtp.host}`);
      return true;
    } catch (error) {
      logger.error(`Email: cannot send through ${config.smtp.host}: ${error.message}`);
      return false;
    }
  }

  return {
    checkDelivery,
    isAvailable: () => Boolean(transporter || (config.nodeEnv !== 'production' && config.auth.devAuthEmails)),
    sendVerificationEmail: (details) => send('verification', details),
    sendPasswordResetEmail: (details) => send('reset', details)
  };
}

module.exports = { createEmailService };
