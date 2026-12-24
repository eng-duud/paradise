import { normalizePhoneNumber } from '../../_shared/index.ts';
import { getSql, isPgUniqueViolation } from '../config/db.ts';
import { getEnv } from '../config/env.ts';
import { AppError } from '../lib/errors.ts';
import type { Row } from '../lib/mappers.ts';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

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

const CONTACT_REQUEST_MARKUP = {
  keyboard: [[{ text: '📱 مشاركة رقم هاتفي', request_contact: true }]],
  one_time_keyboard: true,
  resize_keyboard: true,
};

const REMOVE_KEYBOARD_MARKUP = { remove_keyboard: true };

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

  // Direct phone-number contact verification
  if (msg.contact) {
    if (msg.contact.user_id !== msg.from.id) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '⚠️ لا يمكن قبول جهة اتصال محوّلة. يرجى الضغط على زر «مشاركة رقم هاتفي» بالأسفل لمشاركة رقمك الشخصي فقط.',
        reply_markup: CONTACT_REQUEST_MARKUP,
      });
      return { handled: true, reason: 'CONTACT_NOT_OWNED_BY_SENDER' };
    }

    const normalizedContactPhone = normalizeTelegramPhone(msg.contact.phone_number);
    if (!normalizedContactPhone) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '⚠️ تعذّر قراءة رقم الهاتف المشارك. يرجى التأكد من رقمك والمحاولة مرة أخرى أو التواصل مع إدارة متجر بارادايس.',
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'INVALID_PHONE_NUMBER' };
    }

    const userRows = await sql<Row[]>`
      SELECT * FROM "User"
      WHERE "phone" = ${normalizedContactPhone}
      LIMIT 1
    `;
    const user = userRows[0];

    if (!user) {
      await sendTelegramMessage({
        chat_id: chatId,
        text:
          `❌ هذا الرقم (${normalizedContactPhone}) غير مسجّل في متجر بارادايس.\n\n` +
          `يرجى إنشاء حساب جديد على الموقع باستخدام نفس رقم هاتفك هذا، ثم العودة هنا ومشاركة رقمك لتفعيله فوراً.`,
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'USER_NOT_FOUND' };
    }

    if (user.status === 'SUSPENDED') {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '⚠️ هذا الحساب موقوف حالياً. يرجى التواصل مع إدارة متجر بارادايس.',
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'ACCOUNT_SUSPENDED' };
    }

    if (user.status === 'ACTIVE') {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '✅ حسابك في بارادايس مفعّل بالفعل! يمكنك العودة إلى الموقع والمتابعة مباشرةً.',
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'ALREADY_ACTIVE' };
    }

    const linkedRows = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "User"
      WHERE "telegramUserId" = ${fromId} AND "id" <> ${String(user.id)}
      LIMIT 1
    `;
    if (linkedRows.length > 0) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: '❌ حساب تيليجرام هذا مرتبط مسبقاً بحساب آخر في متجر بارادايس.',
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'TELEGRAM_ALREADY_LINKED' };
    }

    await sql`
      UPDATE "User"
      SET
        "status" = 'ACTIVE',
        "verificationMethod" = 'TELEGRAM',
        "verifiedAt" = NOW() AT TIME ZONE 'UTC',
        "telegramUserId" = ${fromId},
        "telegramUsername" = ${msg.from.username ?? null},
        "pendingTelegramUserId" = NULL,
        "pendingTelegramChatId" = NULL,
        "pairingCipherHash" = NULL,
        "pairingCipherExpiresAt" = NULL,
        "activationCodeHash" = NULL,
        "activationCodeExpiresAt" = NULL,
        "activationAttempts" = 0,
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${String(user.id)}
    `;

    await sendTelegramMessage({
      chat_id: chatId,
      text:
        `✅ تم التحقق من رقمك وتفعيل حسابك في متجر بارادايس بنجاح!\n\n` +
        `ارجع الآن إلى الموقع، وستتحدث الصفحة تلقائياً خلال لحظات.`,
      reply_markup: REMOVE_KEYBOARD_MARKUP,
    });

    return { handled: true, reason: 'ACCOUNT_ACTIVATED' };
  }

  // Any /start command or text message immediately prompts for phone number sharing
  const rawText = msg.text?.trim() ?? '';
  if (!rawText) {
    return { handled: false, reason: 'EMPTY_TEXT' };
  }

  const firstName = msg.from.first_name?.trim();
  const greeting = firstName ? `مرحباً ${firstName} 🌿` : 'مرحباً بك في بوت متجر بارادايس 🌿';

  await sendTelegramMessage({
    chat_id: chatId,
    text:
      `${greeting}\n\n` +
      `لتوثيق وتفعيل حسابك في متجر بارادايس تلقائياً، اضغط على زر «مشاركة رقم هاتفي» بالأسفل للتحقق من رقمك المسجّل في الموقع.`,
    reply_markup: CONTACT_REQUEST_MARKUP,
  });

  return { handled: true, reason: 'CONTACT_REQUESTED' };
}
