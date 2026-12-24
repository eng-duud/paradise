import { normalizePhoneNumber, type TelegramPairingCipherDTO } from '../../_shared/index.ts';
import { getSql, isPgUniqueViolation, toDate } from '../config/db.ts';
import { getEnv } from '../config/env.ts';
import { AppError } from '../lib/errors.ts';
import type { Row } from '../lib/mappers.ts';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const CIPHER_TTL_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function randomIndex(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function randomFromAlphabet(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[randomIndex(CODE_ALPHABET.length)];
  }
  return out;
}

function randomSixDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100000 + (buf[0] % 900000));
}

export function normalizeCipherInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

async function hmacSha256Hex(secret: string, value: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(value));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hmacVerificationHash(purpose: 'cipher' | 'otp', value: string): Promise<string> {
  const env = getEnv();
  const normalized = purpose === 'cipher' ? normalizeCipherInput(value) : value.trim();
  return hmacSha256Hex(`${env.JWT_SECRET}:verify:${purpose}`, normalized);
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function ensureWhatsappVerificationCode(
  userId: string,
  forceRegenerate = false
): Promise<string> {
  const sql = getSql();
  if (!forceRegenerate) {
    const existing = await sql<Array<{ whatsappVerificationCode: string | null }>>`
      SELECT "whatsappVerificationCode" FROM "User" WHERE "id" = ${userId} LIMIT 1
    `;
    if (existing[0]?.whatsappVerificationCode) {
      return existing[0].whatsappVerificationCode;
    }
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = `WA-${randomFromAlphabet(6)}`;
    try {
      const updated = await sql<Array<{ whatsappVerificationCode: string }>>`
        UPDATE "User"
        SET "whatsappVerificationCode" = ${code}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${userId}
        RETURNING "whatsappVerificationCode"
      `;
      if (updated[0]?.whatsappVerificationCode) return updated[0].whatsappVerificationCode;
    } catch (err) {
      if (isPgUniqueViolation(err)) continue;
      throw err;
    }
  }

  throw new AppError(500, 'تعذر توليد كود توثيق واتساب فريد، حاول مجدداً', 'CODE_GENERATION_FAILED');
}

export async function issueTelegramPairingCipher(userId: string): Promise<TelegramPairingCipherDTO> {
  const env = getEnv();
  const sql = getSql();
  const cipher = `PRD-${randomFromAlphabet(4)}-${randomFromAlphabet(4)}`;
  const expiresAt = new Date(Date.now() + CIPHER_TTL_MS);
  const cipherHash = await hmacVerificationHash('cipher', cipher);

  await sql`
    UPDATE "User"
    SET
      "pairingCipherHash" = ${cipherHash},
      "pairingCipherExpiresAt" = ${expiresAt.toISOString()},
      "pendingTelegramUserId" = NULL,
      "pendingTelegramChatId" = NULL,
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${userId}
  `;

  const botUsername = env.TELEGRAM_BOT_USERNAME;
  const deepLink =
    env.isTelegramConfigured && botUsername
      ? `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(cipher)}`
      : null;

  return {
    cipher,
    expiresAt: expiresAt.toISOString(),
    botUsername,
    deepLink,
    telegramEnabled: env.isTelegramConfigured,
  };
}

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    from?: { id: number; username?: string; first_name?: string };
    chat: { id: number };
    text?: string;
    contact?: { phone_number: string; user_id?: number };
  };
}

async function sendTelegramMessage(payload: {
  chat_id: number | string;
  text: string;
  reply_markup?: Record<string, unknown>;
}): Promise<void> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) return;
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(`Telegram sendMessage failed (${res.status}):`, body.slice(0, 200));
  }
}

function normalizeTelegramPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return null;
  const withPlus = cleaned.startsWith('+') || cleaned.startsWith('00') ? cleaned : `+${cleaned}`;
  return normalizePhoneNumber(withPlus) ?? normalizePhoneNumber(cleaned);
}

export async function processTelegramUpdate(
  update: TelegramUpdate
): Promise<{ handled: boolean; reason: string }> {
  const msg = update.message;
  if (!msg || !msg.from || !msg.chat) {
    return { handled: false, reason: 'NO_MESSAGE' };
  }

  const sql = getSql();
  const fromId = String(msg.from.id);
  const chatId = String(msg.chat.id);
  const removeKeyboard = { remove_keyboard: true };

  // Step 2: Native contact verification
  if (msg.contact) {
    if (msg.contact.user_id !== msg.from.id) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '⚠️ لا يمكن قبول جهة اتصال محوّلة. يرجى استخدام زر مشاركة رقمك الشخصي بالأسفل فقط.',
      });
      return { handled: true, reason: 'CONTACT_NOT_OWNED_BY_SENDER' };
    }

    const pendingRows = await sql<Row[]>`
      SELECT * FROM "User"
      WHERE "pendingTelegramUserId" = ${fromId} AND "status" = 'PENDING_APPROVAL'
      LIMIT 1
    `;
    const pendingUser = pendingRows[0];
    if (!pendingUser) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '⚠️ لا يوجد طلب ربط نشط لحسابك حالياً. أرسل شيفرة الربط الجديدة من صفحة تفعيل الحساب في متجر بارادايس.',
        reply_markup: removeKeyboard,
      });
      return { handled: true, reason: 'NO_PENDING_PAIRING' };
    }

    const normalizedContactPhone = normalizeTelegramPhone(msg.contact.phone_number);
    if (!normalizedContactPhone || normalizedContactPhone !== String(pendingUser.phone)) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: `❌ رقم الهاتف المشارك لا يطابق الرقم المسجّل في حساب بارادايس (${String(pendingUser.phone)}). يرجى التسجيل بنفس رقم تيليجرام أو استخدام طريقة التوثيق عبر واتساب.`,
        reply_markup: removeKeyboard,
      });
      return { handled: true, reason: 'PHONE_MISMATCH' };
    }

    const linkedRows = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "User"
      WHERE "telegramUserId" = ${fromId} AND "id" <> ${String(pendingUser.id)}
      LIMIT 1
    `;
    if (linkedRows.length > 0) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '❌ حساب تيليجرام هذا مرتبط مسبقاً بحساب آخر في المتجر.',
        reply_markup: removeKeyboard,
      });
      return { handled: true, reason: 'TELEGRAM_ALREADY_LINKED' };
    }

    const otpCode = randomSixDigitOtp();
    const otpHash = await hmacVerificationHash('otp', otpCode);
    const otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);

    await sql`
      UPDATE "User"
      SET
        "telegramUserId" = ${fromId},
        "telegramUsername" = ${msg.from.username ?? null},
        "pendingTelegramUserId" = NULL,
        "pendingTelegramChatId" = NULL,
        "pairingCipherHash" = NULL,
        "pairingCipherExpiresAt" = NULL,
        "activationCodeHash" = ${otpHash},
        "activationCodeExpiresAt" = ${otpExpiresAt.toISOString()},
        "activationAttempts" = 0,
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${String(pendingUser.id)}
    `;

    await sendTelegramMessage({
      chat_id: chatId,
      text:
        `✅ تم التحقق من رقمك بنجاح!\n\n` +
        `كود تفعيل حسابك في بارادايس هو:\n${otpCode}\n\n` +
        `أدخل هذا الكود في صفحة تفعيل الحساب (صالح لمدة 10 دقائق). لا تشاركه مع أي شخص.`,
      reply_markup: removeKeyboard,
    });

    return { handled: true, reason: 'OTP_ISSUED' };
  }

  // Step 1: Pairing cipher command or message
  const rawText = msg.text?.trim() ?? '';
  if (!rawText) {
    return { handled: false, reason: 'EMPTY_TEXT' };
  }

  let candidateCipher = rawText;
  if (rawText.startsWith('/start')) {
    const parts = rawText.split(/\s+/);
    if (parts.length < 2) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: 'مرحباً بك في بوت توثيق متجر بارادايس 🌿\nأرسل شيفرة الربط الظاهرة في صفحة تفعيل الحساب (مثال: PRD-XXXX-XXXX) لبدء التحقق.',
      });
      return { handled: true, reason: 'START_WITHOUT_CIPHER' };
    }
    candidateCipher = parts.slice(1).join('');
  }

  const normalizedCipher = normalizeCipherInput(candidateCipher);
  if (!/^PRD-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(normalizedCipher)) {
    await sendTelegramMessage({
      chat_id: chatId,
      text: 'يرجى إرسال شيفرة الربط الصحيحة كما تظهر في صفحة تفعيل الحساب (مثال: PRD-XXXX-XXXX).',
    });
    return { handled: true, reason: 'INVALID_CIPHER_FORMAT' };
  }

  const cipherHash = await hmacVerificationHash('cipher', normalizedCipher);
  const rows = await sql<Row[]>`
    SELECT * FROM "User"
    WHERE "pairingCipherHash" = ${cipherHash}
      AND "pairingCipherExpiresAt" > (NOW() AT TIME ZONE 'UTC')
    LIMIT 1
  `;
  const user = rows[0];
  if (!user) {
    await sendTelegramMessage({
      chat_id: chatId,
      text: '❌ شيفرة الربط غير صحيحة أو منتهية الصلاحية. اطلب شيفرة جديدة من صفحة تفعيل الحساب في الموقع.',
    });
    return { handled: true, reason: 'CIPHER_NOT_FOUND_OR_EXPIRED' };
  }

  if (user.status === 'ACTIVE') {
    await sendTelegramMessage({
      chat_id: chatId,
      text: '✅ حسابك مفعّل بالفعل! يمكنك تسجيل الدخول وإتمام طلباتك مباشرةً.',
      reply_markup: removeKeyboard,
    });
    return { handled: true, reason: 'ALREADY_ACTIVE' };
  }

  if (user.status === 'SUSPENDED') {
    await sendTelegramMessage({
      chat_id: chatId,
      text: '⚠️ هذا الحساب موقوف حالياً. يرجى التواصل مع إدارة متجر بارادايس.',
      reply_markup: removeKeyboard,
    });
    return { handled: true, reason: 'ACCOUNT_SUSPENDED' };
  }

  await sql.begin(async (tx) => {
    await tx`
      UPDATE "User"
      SET "pendingTelegramUserId" = NULL, "pendingTelegramChatId" = NULL, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "pendingTelegramUserId" = ${fromId} AND "id" <> ${String(user.id)}
    `;
    await tx`
      UPDATE "User"
      SET "pendingTelegramUserId" = ${fromId}, "pendingTelegramChatId" = ${chatId}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${String(user.id)}
    `;
  });

  await sendTelegramMessage({
    chat_id: chatId,
    text:
      `مرحباً ${String(user.name)} 🌿\n` +
      `تم العثور على طلب تفعيل حسابك.\n\n` +
      `لإصدار كود التفعيل تلقائياً، اضغط الزر بالأسفل لمشاركة رقم هاتفك الموثّق في تيليجرام:`,
    reply_markup: {
      keyboard: [[{ text: '📱 مشاركة رقم هاتفي للتحقق', request_contact: true }]],
      one_time_keyboard: true,
      resize_keyboard: true,
    },
  });

  return { handled: true, reason: 'CONTACT_REQUESTED' };
}

export async function verifyTelegramActivationCode(userId: string, rawCode: string): Promise<Row> {
  const sql = getSql();
  const rows = await sql<Row[]>`SELECT * FROM "User" WHERE "id" = ${userId} LIMIT 1`;
  const user = rows[0];
  if (!user) {
    throw new AppError(404, 'المستخدم غير موجود', 'USER_NOT_FOUND');
  }
  if (user.status === 'SUSPENDED') {
    throw new AppError(403, 'هذا الحساب موقوف من الإدارة', 'ACCOUNT_SUSPENDED');
  }
  if (user.status === 'ACTIVE') {
    return user;
  }

  const hash = user.activationCodeHash as string | null;
  const expiresAt = toDate(user.activationCodeExpiresAt as string | Date | null);
  if (!hash || !expiresAt) {
    throw new AppError(
      400,
      'لم يصدر كود تفعيل بعد. أرسل شيفرة الربط إلى بوت تيليجرام أولاً أو استخدم طريقة واتساب.',
      'OTP_NOT_ISSUED'
    );
  }

  if (expiresAt.getTime() < Date.now()) {
    await sql`
      UPDATE "User"
      SET "activationCodeHash" = NULL, "activationCodeExpiresAt" = NULL, "activationAttempts" = 0, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${userId}
    `;
    throw new AppError(400, 'انتهت صلاحية كود التفعيل، يرجى توليد شيفرة ربط جديدة', 'OTP_EXPIRED');
  }

  const attempts = Number(user.activationAttempts ?? 0);
  if (attempts >= MAX_OTP_ATTEMPTS) {
    await sql`
      UPDATE "User"
      SET "activationCodeHash" = NULL, "activationCodeExpiresAt" = NULL, "activationAttempts" = 0, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${userId}
    `;
    throw new AppError(
      429,
      'تم تجاوز عدد المحاولات المسموح به. يرجى توليد شيفرة ربط جديدة.',
      'TOO_MANY_ATTEMPTS'
    );
  }

  const candidateHash = await hmacVerificationHash('otp', rawCode);
  if (!timingSafeEqualStr(candidateHash, hash)) {
    const nextAttempts = attempts + 1;
    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      await sql`
        UPDATE "User"
        SET "activationCodeHash" = NULL, "activationCodeExpiresAt" = NULL, "activationAttempts" = 0, "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${userId}
      `;
    } else {
      await sql`
        UPDATE "User"
        SET "activationAttempts" = ${nextAttempts}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${userId}
      `;
    }
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
    throw new AppError(
      400,
      remaining > 0
        ? `كود التفعيل غير صحيح. تبقّت لك ${remaining} محاولات.`
        : 'كود التفعيل غير صحيح وتم إبطاله لكثرة المحاولات. يرجى طلب شيفرة ربط جديدة.',
      'INVALID_OTP'
    );
  }

  const updated = await sql<Row[]>`
    UPDATE "User"
    SET
      "status" = 'ACTIVE',
      "verificationMethod" = 'TELEGRAM',
      "verifiedAt" = NOW() AT TIME ZONE 'UTC',
      "activationCodeHash" = NULL,
      "activationCodeExpiresAt" = NULL,
      "activationAttempts" = 0,
      "pairingCipherHash" = NULL,
      "pairingCipherExpiresAt" = NULL,
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${userId}
    RETURNING *
  `;
  return updated[0];
}
