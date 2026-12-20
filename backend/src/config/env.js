require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gst_task_manager',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
  clientOrigins: (process.env.CLIENT_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'GST Task Manager <no-reply@example.com>',
  },
  gst: {
    providerName: process.env.GST_PROVIDER_NAME || 'GST provider',
    baseUrl: (process.env.GST_PROVIDER_BASE_URL || '').replace(/\/$/, ''),
    apiKey: process.env.GST_PROVIDER_API_KEY || '',
    apiKeyHeader: process.env.GST_PROVIDER_API_KEY_HEADER || 'x-api-key',
    captchaPath: process.env.GST_CAPTCHA_PATH || '/captcha',
    searchPath: process.env.GST_SEARCH_PATH || '/search',
    timeoutMs: Number(process.env.GST_TIMEOUT_MS) || 15000,
  },
  allowSeed: process.env.ALLOW_SEED === 'true',
};
env.isProd = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';

if (!env.jwtSecret) {
  if (env.isProd) throw new Error('JWT_SECRET must be set in production');
  env.jwtSecret = 'dev-only-insecure-secret-change-me';
}

module.exports = env;
