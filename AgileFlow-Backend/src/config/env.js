const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    database: process.env.DB_NAME || 'agileflow',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10)
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'development-only-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '1h'
  },
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS || 12),
  auth: {
    codeTtlMinutes: Number(process.env.AUTH_CODE_TTL_MINUTES || 10),
    emailDeliveryMode: process.env.EMAIL_DELIVERY_MODE || 'console',
    devAuthEmails: process.env.DEV_AUTH_EMAILS === 'true'
  },
  uploads: {
    directory: process.env.UPLOAD_DIR || 'uploads/attachments',
    maxFileSize: Number(process.env.MAX_UPLOAD_FILE_SIZE || 10 * 1024 * 1024)
  },
  images: {
    directory: process.env.IMAGE_UPLOAD_DIR || 'uploads/images',
    maxFileSize: Number(process.env.MAX_IMAGE_FILE_SIZE || 5 * 1024 * 1024)
  },
  push: {
    apiUrl: process.env.EXPO_PUSH_API_URL || 'https://exp.host/--/api/v2/push',
    accessToken: process.env.EXPO_ACCESS_TOKEN || ''
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || ''
  }
};

if (env.nodeEnv !== 'development' && env.nodeEnv !== 'test' && env.jwt.secret === 'development-only-change-me') {
  throw new Error('JWT_SECRET must be configured in production');
}

if (!Number.isInteger(env.bcryptSaltRounds) || env.bcryptSaltRounds < 10 || env.bcryptSaltRounds > 15) {
  throw new Error('BCRYPT_SALT_ROUNDS must be an integer between 10 and 15');
}

module.exports = { env };
