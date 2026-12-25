import { Hono } from 'hono';
import bcrypt from 'bcryptjs';
import {
  loginSchema,
  registerSchema,
  resendLogin2faSchema,
  verifyLogin2faSchema,
} from '../../_shared/index.ts';
import { getSql, newId } from '../config/db.ts';
import { getEnv } from '../config/env.ts';
import {
  clearAuthCookie,
  getOptionalUser,
  mapAuthUser,
  requireAuthUser,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedUser,
} from '../lib/auth.ts';
import { AppError } from '../lib/errors.ts';
import { checkRateLimit } from '../lib/rate-limit.ts';
import {
  createAndSendLogin2faChallenge,
  ensureWhatsappVerificationCode,
  processTelegramUpdate,
  resendLogin2faChallenge,
  timingSafeEqualStr,
  verifyLogin2faChallenge,
  type TelegramUpdate,
} from '../services/telegram.service.ts';

export const authRoutes = new Hono();

authRoutes.post('/register', async (c) => {
  checkRateLimit(c, 'auth', 30, 15 * 60 * 1000, 'محاولات كثيرة، يرجى المحاولة لاحقاً');
  const body = await c.req.json().catch(() => ({}));
  const input = registerSchema.parse(body);

  const sql = getSql();
  const existing = await sql<Array<{ id: string }>>`
    SELECT "id" FROM "User" WHERE "phone" = ${input.phone} LIMIT 1
  `;
  if (existing.length > 0) {
    throw new AppError(409, 'رقم الهاتف مسجل مسبقاً', 'PHONE_EXISTS');
  }

  // Cost 10 stays comfortably inside Supabase Edge Functions' 2s CPU budget
  const passwordHash = await bcrypt.hash(input.password, 10);
  const id = newId();
  const createdRows = await sql<AuthenticatedUser[]>`
    INSERT INTO "User" (
      "id", "name", "phone", "passwordHash", "role", "status",
      "verificationMethod", "createdAt", "updatedAt"
    ) VALUES (
      ${id}, ${input.name}, ${input.phone}, ${passwordHash}, 'CUSTOMER',
      'PENDING_APPROVAL', 'NONE', NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
    )
    RETURNING
      "id", "name", "phone", "role", "status", "verificationMethod",
      "verifiedAt", "telegramUserId", "whatsappVerificationCode", "createdAt"
  `;
  const created = createdRows[0];

  const whatsappCode = await ensureWhatsappVerificationCode(created.id);

  const token = await signAuthToken(created.id, created.role);
  setAuthCookie(c, token);

  const env = getEnv();
  return c.json(
    {
      user: mapAuthUser({ ...created, whatsappVerificationCode: whatsappCode }),
      telegramEnabled: env.isTelegramConfigured,
      telegramBotUsername: env.TELEGRAM_BOT_USERNAME,
    },
    201
  );
});

authRoutes.post('/login', async (c) => {
  checkRateLimit(c, 'auth', 30, 15 * 60 * 1000, 'محاولات كثيرة، يرجى المحاولة لاحقاً');
  const body = await c.req.json().catch(() => ({}));
  const input = loginSchema.parse(body);

  const sql = getSql();
  const rows = await sql<Array<AuthenticatedUser & { passwordHash: string }>>`
    SELECT
      "id", "name", "phone", "passwordHash", "role", "status", "verificationMethod",
      "verifiedAt", "telegramUserId", "whatsappVerificationCode", "createdAt"
    FROM "User"
    WHERE "phone" = ${input.phone}
    LIMIT 1
  `;
  const user = rows[0];
  if (!user) {
    throw new AppError(401, 'رقم الهاتف أو كلمة المرور غير صحيحة', 'INVALID_CREDENTIALS');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'رقم الهاتف أو كلمة المرور غير صحيحة', 'INVALID_CREDENTIALS');
  }

  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'تم إيقاف هذا الحساب من قبل الإدارة', 'ACCOUNT_SUSPENDED');
  }

  const otp = await createAndSendLogin2faChallenge({
    id: user.id,
    name: user.name,
    phone: user.phone,
    role: user.role,
    status: user.status,
    telegramUserId: user.telegramUserId,
  });

  const env = getEnv();
  if (otp.required) {
    return c.json({
      requires2fa: true,
      challengeId: otp.challengeId,
      expiresInSeconds: otp.expiresInSeconds,
      resendAfterSeconds: otp.resendAfterSeconds,
      telegramEnabled: env.isTelegramConfigured,
      telegramBotUsername: env.TELEGRAM_BOT_USERNAME,
    });
  }

  const whatsappCode =
    user.status === 'PENDING_APPROVAL' && !user.whatsappVerificationCode
      ? await ensureWhatsappVerificationCode(user.id)
      : user.whatsappVerificationCode;

  const token = await signAuthToken(user.id, user.role);
  setAuthCookie(c, token);

  return c.json({
    requires2fa: false,
    user: mapAuthUser({ ...user, whatsappVerificationCode: whatsappCode }),
    twoFactorWarning: otp.warning,
    telegramEnabled: env.isTelegramConfigured,
    telegramBotUsername: env.TELEGRAM_BOT_USERNAME,
  });
});

authRoutes.post('/login/verify-2fa', async (c) => {
  checkRateLimit(c, 'auth_2fa', 25, 10 * 60 * 1000, 'محاولات تحقق كثيرة، يرجى الانتظار قليلاً');
  const body = await c.req.json().catch(() => ({}));
  const input = verifyLogin2faSchema.parse(body);

  const userId = await verifyLogin2faChallenge(input.challengeId, input.code);
  const sql = getSql();
  const rows = await sql<AuthenticatedUser[]>`
    SELECT
      "id", "name", "phone", "role", "status", "verificationMethod",
      "verifiedAt", "telegramUserId", "whatsappVerificationCode", "createdAt"
    FROM "User"
    WHERE "id" = ${userId}
    LIMIT 1
  `;
  const user = rows[0];
  if (!user) {
    throw new AppError(404, 'المستخدم غير موجود', 'USER_NOT_FOUND');
  }
  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'تم إيقاف هذا الحساب من قبل الإدارة', 'ACCOUNT_SUSPENDED');
  }

  const token = await signAuthToken(user.id, user.role);
  setAuthCookie(c, token);

  const env = getEnv();
  return c.json({
    user: mapAuthUser(user),
    telegramEnabled: env.isTelegramConfigured,
    telegramBotUsername: env.TELEGRAM_BOT_USERNAME,
  });
});

authRoutes.post('/login/resend-2fa', async (c) => {
  checkRateLimit(c, 'auth_2fa_resend', 10, 10 * 60 * 1000, 'محاولات إعادة إرسال كثيرة، يرجى الانتظار قليلاً');
  const body = await c.req.json().catch(() => ({}));
  const input = resendLogin2faSchema.parse(body);
  const result = await resendLogin2faChallenge(input.challengeId);
  return c.json({ ok: true, ...result });
});

authRoutes.post('/logout', (c) => {
  clearAuthCookie(c);
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const user = await getOptionalUser(c);
  const env = getEnv();
  return c.json({
    user: user ? mapAuthUser(user) : null,
    telegramEnabled: env.isTelegramConfigured,
    telegramBotUsername: env.TELEGRAM_BOT_USERNAME,
  });
});

authRoutes.get('/activation/status', async (c) => {
  const user = await requireAuthUser(c);
  const env = getEnv();
  return c.json({
    status: user.status,
    verificationMethod: user.verificationMethod,
    verifiedAt: user.verifiedAt,
    telegramEnabled: env.isTelegramConfigured,
    botUsername: env.TELEGRAM_BOT_USERNAME,
    user: mapAuthUser(user),
  });
});

authRoutes.post('/activation/whatsapp-code', async (c) => {
  checkRateLimit(c, 'activation', 25, 10 * 60 * 1000, 'محاولات تفعيل كثيرة، يرجى الانتظار قليلاً');
  const user = await requireAuthUser(c);
  if (user.status === 'ACTIVE' || user.role === 'ADMIN') {
    throw new AppError(400, 'حسابك مفعّل بالفعل', 'ALREADY_ACTIVE');
  }
  const body = (await c.req.json().catch(() => ({}))) as { regenerate?: unknown };
  const whatsappVerificationCode = await ensureWhatsappVerificationCode(user.id, Boolean(body?.regenerate));
  return c.json({ whatsappVerificationCode });
});

authRoutes.post('/telegram/webhook', async (c) => {
  const env = getEnv();
  if (!env.isTelegramConfigured || env.TELEGRAM_MODE !== 'webhook') {
    return c.json({ error: 'Telegram webhook is disabled' }, 404);
  }

  if (env.TELEGRAM_WEBHOOK_SECRET) {
    const provided = c.req.header('x-telegram-bot-api-secret-token') ?? '';
    if (!timingSafeEqualStr(env.TELEGRAM_WEBHOOK_SECRET, provided)) {
      return c.json({ error: 'Invalid webhook secret' }, 403);
    }
  }

  const update = (await c.req.json().catch(() => ({}))) as TelegramUpdate;
  await processTelegramUpdate(update);
  return c.json({ ok: true });
});
