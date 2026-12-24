function readEnv(key: string, fallback = ''): string {
  const denoEnv = (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env;
  if (denoEnv) {
    return (denoEnv.get(key) ?? fallback).trim();
  }
  const nodeEnv = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
  return (nodeEnv?.[key] ?? fallback).trim();
}

export interface ApiEnv {
  NODE_ENV: string;
  DATABASE_URL: string;
  CLIENT_ORIGIN: string;
  allowedOrigins: string[];
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  COOKIE_SAMESITE: 'Lax' | 'Strict' | 'None';
  COOKIE_SECURE: boolean;
  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
  CLOUDINARY_FOLDER: string;
  TELEGRAM_MODE: 'disabled' | 'webhook';
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_BOT_USERNAME: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  TELEGRAM_ADMIN_CHAT_ID: string;
  isTelegramConfigured: boolean;
  isCloudinaryConfigured: boolean;
}

let cachedEnv: ApiEnv | null = null;

export function getEnv(): ApiEnv {
  if (cachedEnv) return cachedEnv;

  const nodeEnv = readEnv('NODE_ENV', 'production');
  const databaseUrl = readEnv('SUPABASE_DB_URL') || readEnv('DATABASE_URL');
  const jwtSecret = readEnv('JWT_SECRET');
  const clientOrigin = readEnv('CLIENT_ORIGIN');
  const rawSameSite = readEnv('COOKIE_SAMESITE', 'lax').toLowerCase();
  const sameSite: 'Lax' | 'Strict' | 'None' =
    rawSameSite === 'none' ? 'None' : rawSameSite === 'strict' ? 'Strict' : 'Lax';
  const cookieSecure = readEnv('COOKIE_SECURE', nodeEnv === 'production' ? 'true' : 'false') === 'true';

  const cloudName = readEnv('CLOUDINARY_CLOUD_NAME');
  const apiKey = readEnv('CLOUDINARY_API_KEY');
  const apiSecret = readEnv('CLOUDINARY_API_SECRET');
  const cloudinaryFolder = readEnv('CLOUDINARY_FOLDER', 'paradise-store');

  const rawTgMode = readEnv('TELEGRAM_MODE', 'disabled').toLowerCase();
  const telegramMode: 'disabled' | 'webhook' = rawTgMode === 'webhook' ? 'webhook' : 'disabled';
  const telegramBotToken = readEnv('TELEGRAM_BOT_TOKEN');
  const telegramBotUsername = readEnv('TELEGRAM_BOT_USERNAME').replace(/^@+/, '');
  const telegramWebhookSecret = readEnv('TELEGRAM_WEBHOOK_SECRET');

  if (!databaseUrl) {
    throw new Error('Missing SUPABASE_DB_URL / DATABASE_URL secret.');
  }
  if (jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }
  if (sameSite === 'None' && !cookieSecure) {
    throw new Error('COOKIE_SAMESITE=none requires COOKIE_SECURE=true.');
  }
  if (telegramMode === 'webhook' && !telegramWebhookSecret) {
    throw new Error('TELEGRAM_MODE=webhook requires TELEGRAM_WEBHOOK_SECRET.');
  }

  const isCloudinaryConfigured = Boolean(cloudName && apiKey && apiSecret);
  if (nodeEnv === 'production' && !isCloudinaryConfigured) {
    throw new Error('Missing Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).');
  }

  const configuredOrigins = clientOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  const allowedOrigins = Array.from(
    new Set([
      ...configuredOrigins,
      // Canonical public Vercel alias; keep CSRF protection working even
      // when a proxy omits the configured CLIENT_ORIGIN at cold start.
      'https://paradise-opal.vercel.app',
    ])
  );

  cachedEnv = {
    NODE_ENV: nodeEnv,
    DATABASE_URL: databaseUrl,
    CLIENT_ORIGIN: clientOrigin,
    allowedOrigins,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: readEnv('JWT_EXPIRES_IN', '7d'),
    COOKIE_SAMESITE: sameSite,
    COOKIE_SECURE: nodeEnv === 'production' ? true : cookieSecure,
    CLOUDINARY_CLOUD_NAME: cloudName,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: apiSecret,
    CLOUDINARY_FOLDER: cloudinaryFolder,
    TELEGRAM_MODE: telegramMode,
    TELEGRAM_BOT_TOKEN: telegramBotToken,
    TELEGRAM_BOT_USERNAME: telegramBotUsername,
    TELEGRAM_WEBHOOK_SECRET: telegramWebhookSecret,
    TELEGRAM_ADMIN_CHAT_ID: readEnv('TELEGRAM_ADMIN_CHAT_ID'),
    isTelegramConfigured: Boolean(telegramBotToken && telegramMode === 'webhook'),
    isCloudinaryConfigured,
  };

  return cachedEnv;
}
