import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const isCorsOriginAllowed = (origin, allowedOrigins = []) => {
  if (!origin) return true;
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.some((pattern) => {
    if (pattern === '*' || pattern === normalizedOrigin) return true;
    if (!pattern.includes('*')) return false;
    const regexStr = `^${pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')}$`;
    return new RegExp(regexStr).test(normalizedOrigin);
  });
};

export const DEV_FALLBACKS = {
  jwtAccessSecrets: [
    'madhav_oil_dev_access_secret_key_2026_do_not_use_in_prod_998877',
    'replace_with_strong_access_secret_key_min_32_chars',
  ],
  jwtRefreshSecrets: [
    'madhav_oil_dev_refresh_secret_key_2026_do_not_use_in_prod_112233',
    'replace_with_strong_refresh_secret_key_min_32_chars',
  ],
  whatsappWebhookVerifyTokens: ['madhav_oil_webhook_verify_token'],
};

export const validateProductionEnv = (rawEnv = process.env) => {
  if ((rawEnv.NODE_ENV || 'development') !== 'production') {
    return;
  }

  const errors = [];
  const accessSecret = rawEnv.JWT_ACCESS_SECRET?.trim() || '';
  const refreshSecret = rawEnv.JWT_REFRESH_SECRET?.trim() || '';
  const webhookVerifyToken = rawEnv.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || '';
  const smtpHost = rawEnv.SMTP_HOST?.trim() || '';
  const smtpFrom = rawEnv.SMTP_FROM?.trim() || '';
  const smtpUser = rawEnv.SMTP_USER?.trim() || '';
  const smtpPass = rawEnv.SMTP_PASS?.trim() || '';

  if (!accessSecret || accessSecret.length < 32 || DEV_FALLBACKS.jwtAccessSecrets.includes(accessSecret)) {
    errors.push(
      'JWT_ACCESS_SECRET must be set to a unique strong secret (at least 32 characters) in production'
    );
  }

  if (
    !refreshSecret ||
    refreshSecret.length < 32 ||
    DEV_FALLBACKS.jwtRefreshSecrets.includes(refreshSecret)
  ) {
    errors.push(
      'JWT_REFRESH_SECRET must be set to a unique strong secret (at least 32 characters) in production'
    );
  }

  if (accessSecret && refreshSecret && accessSecret === refreshSecret) {
    errors.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be identical in production');
  }

  if (
    !webhookVerifyToken ||
    DEV_FALLBACKS.whatsappWebhookVerifyTokens.includes(webhookVerifyToken)
  ) {
    errors.push(
      'WHATSAPP_WEBHOOK_VERIFY_TOKEN must be set to a non-default secret value in production'
    );
  }

  if (!smtpHost || !smtpFrom) {
    errors.push('SMTP_HOST and SMTP_FROM must be configured in production to deliver password reset emails');
  }

  if (Boolean(smtpUser) !== Boolean(smtpPass)) {
    errors.push('SMTP_USER and SMTP_PASS must either both be set or both be empty');
  }

  if (errors.length > 0) {
    throw new Error(`Invalid production environment configuration:\n- ${errors.join('\n- ')}`);
  }
};

const isProduction = (process.env.NODE_ENV || 'development') === 'production';
const corsOrigins = parseOrigins(process.env.CORS_ORIGIN);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri:
    process.env.NODE_ENV === 'test'
      ? process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/madhav_oil_business_portal_test'
      : process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/madhav_oil_business_portal',
  jwtAccessSecret: isProduction
    ? process.env.JWT_ACCESS_SECRET?.trim() || ''
    : process.env.JWT_ACCESS_SECRET?.trim() || DEV_FALLBACKS.jwtAccessSecrets[0],
  jwtRefreshSecret: isProduction
    ? process.env.JWT_REFRESH_SECRET?.trim() || ''
    : process.env.JWT_REFRESH_SECRET?.trim() || DEV_FALLBACKS.jwtRefreshSecrets[0],
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  corsOrigins,
  frontendUrl:
    process.env.FRONTEND_URL?.trim() ||
    corsOrigins.find((o) => o !== '*') ||
    'http://localhost:5173',
  smtp: {
    host: process.env.SMTP_HOST?.trim() || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER?.trim() || '',
    pass: process.env.SMTP_PASS?.trim() || '',
    from: process.env.SMTP_FROM?.trim() || 'no-reply@madhavoil.local',
  },
  whatsapp: {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '',
    testRecipient: process.env.WHATSAPP_TEST_RECIPIENT?.trim() || '',
    apiVersion: process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME?.trim() || '',
    webhookVerifyToken: isProduction
      ? process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() || ''
      : process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim() ||
      DEV_FALLBACKS.whatsappWebhookVerifyTokens[0],
  },
};
