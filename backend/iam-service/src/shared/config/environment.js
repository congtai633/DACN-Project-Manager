require('dotenv').config();

const env = {
  PORT:     process.env.PORT     || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',

  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/iam_service',

  JWT_SECRET:             process.env.JWT_SECRET             || 'dev_access_secret',
  JWT_EXPIRES_IN:         process.env.JWT_EXPIRES_IN         || '15m',
  JWT_REFRESH_SECRET:     process.env.JWT_REFRESH_SECRET     || 'dev_refresh_secret',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  BCRYPT_SALT_ROUNDS: Number(process.env.BCRYPT_SALT_ROUNDS) || 12,

  // Internal secret — gateway dùng để gọi các endpoint nội bộ IAM
  INTERNAL_SECRET: process.env.INTERNAL_SECRET || 'dev_internal_secret',

  // URL của gateway — IAM dùng để trigger cache invalidation (từ V1)
  GATEWAY_URL: process.env.GATEWAY_URL || 'http://localhost:3000',

  SMTP_HOST:  process.env.SMTP_HOST  || '',
  SMTP_PORT:  Number(process.env.SMTP_PORT) || 587,
  SMTP_USER:  process.env.SMTP_USER  || '',
  SMTP_PASS:  process.env.SMTP_PASS  || '',
  EMAIL_FROM: process.env.EMAIL_FROM || 'noreply@yourapp.com',

  // Browser link used in email. It opens a small gateway page first, then redirects to the mobile app.
  RESET_PASSWORD_WEB_URL: process.env.RESET_PASSWORD_WEB_URL || 'http://localhost:3000/reset-password',

  // Kept for backward compatibility with old code/config. Do not use this as the email href when it is a custom scheme.
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
};

module.exports = env;
