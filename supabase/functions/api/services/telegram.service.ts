import {
  normalizePhoneNumber,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type TelegramAudience,
  type TelegramBroadcastInput,
  type TelegramDirectMessageInput,
  type TelegramSettingsInput,
} from '../../_shared/index.ts';
import { getSql, isPgUniqueViolation, newId, toIso } from '../config/db.ts';
import { getEnv } from '../config/env.ts';
import { AppError } from '../lib/errors.ts';
import type { Row } from '../lib/mappers.ts';
import { getOrCreateSiteSettings } from './site.service.ts';

async function getStoreDisplayName(): Promise<string> {
  try {
    const s = await getOrCreateSiteSettings();
    const name = String(s?.storeNameAr ?? '').trim();
    return name || 'بارادايس';
  } catch {
    return 'بارادايس';
  }
}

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

export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getStoreBaseUrl(): string {
  const env = getEnv();
  const origin = env.allowedOrigins[0] || 'https://paradise-opal.vercel.app';
  return origin.replace(/\/+$/, '');
}

function resolveAbsoluteUrl(raw?: string | null): string | null {
  const value = raw?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return `${getStoreBaseUrl()}${value}`;
  return null;
}

function formatYer(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} ر.ي`;
}

function isMissingSchemaError(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  return (
    e?.code === '42P01' || // undefined_table
    e?.code === '42703' || // undefined_column
    /does not exist/i.test(String(e?.message ?? ''))
  );
}

export interface TelegramSendOutcome {
  ok: boolean;
  status?: number;
  error?: string;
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

let subscriberTablePromise: Promise<void> | null = null;

async function ensureTelegramSubscriberTable(): Promise<void> {
  if (!subscriberTablePromise) {
    subscriberTablePromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS "TelegramSubscriber" (
          "telegramUserId" TEXT NOT NULL,
          "chatId" TEXT NOT NULL,
          "username" TEXT,
          "firstName" TEXT NOT NULL DEFAULT '',
          "lastName" TEXT NOT NULL DEFAULT '',
          "userId" TEXT,
          "phone" TEXT,
          "isBlocked" BOOLEAN NOT NULL DEFAULT false,
          "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

          CONSTRAINT "TelegramSubscriber_pkey" PRIMARY KEY ("telegramUserId")
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS "TelegramSubscriber_isBlocked_idx"
        ON "TelegramSubscriber" ("isBlocked")
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS "TelegramSubscriber_userId_idx"
        ON "TelegramSubscriber" ("userId")
      `;
      await sql`
        ALTER TABLE "TelegramSubscriber" ENABLE ROW LEVEL SECURITY
      `;
      await sql`
        INSERT INTO "TelegramSubscriber" ("telegramUserId", "chatId", "username", "firstName", "userId", "phone")
        SELECT
          u."telegramUserId",
          u."telegramUserId",
          u."telegramUsername",
          u."name",
          u."id",
          u."phone"
        FROM "User" u
        WHERE u."telegramUserId" IS NOT NULL
          AND u."telegramUserId" <> ''
          AND u."role" = 'CUSTOMER'
        ON CONFLICT ("telegramUserId") DO UPDATE SET
          "userId" = COALESCE("TelegramSubscriber"."userId", EXCLUDED."userId"),
          "phone" = COALESCE("TelegramSubscriber"."phone", EXCLUDED."phone"),
          "username" = COALESCE(EXCLUDED."username", "TelegramSubscriber"."username")
      `;
    })().catch((err) => {
      subscriberTablePromise = null;
      console.error('ensureTelegramSubscriberTable failed:', err);
      throw err;
    });
  }
  return subscriberTablePromise;
}

async function upsertTelegramSubscriber(params: {
  telegramUserId: string;
  chatId: string;
  username?: string | null;
  firstName?: string;
  lastName?: string;
  userId?: string | null;
  phone?: string | null;
}): Promise<void> {
  try {
    await ensureTelegramSubscriberTable();
    const sql = getSql();
    await sql`
      INSERT INTO "TelegramSubscriber" (
        "telegramUserId", "chatId", "username", "firstName", "lastName",
        "userId", "phone", "isBlocked", "firstSeenAt", "lastSeenAt"
      ) VALUES (
        ${params.telegramUserId},
        ${params.chatId},
        ${params.username ?? null},
        ${params.firstName ?? ''},
        ${params.lastName ?? ''},
        ${params.userId ?? null},
        ${params.phone ?? null},
        false,
        NOW() AT TIME ZONE 'UTC',
        NOW() AT TIME ZONE 'UTC'
      )
      ON CONFLICT ("telegramUserId") DO UPDATE SET
        "chatId" = EXCLUDED."chatId",
        "username" = COALESCE(EXCLUDED."username", "TelegramSubscriber"."username"),
        "firstName" = CASE WHEN EXCLUDED."firstName" <> '' THEN EXCLUDED."firstName" ELSE "TelegramSubscriber"."firstName" END,
        "lastName" = CASE WHEN EXCLUDED."lastName" <> '' THEN EXCLUDED."lastName" ELSE "TelegramSubscriber"."lastName" END,
        "userId" = COALESCE(EXCLUDED."userId", "TelegramSubscriber"."userId"),
        "phone" = COALESCE(EXCLUDED."phone", "TelegramSubscriber"."phone"),
        "isBlocked" = false,
        "lastSeenAt" = NOW() AT TIME ZONE 'UTC'
    `;
  } catch (err) {
    console.error('upsertTelegramSubscriber error:', err);
  }
}

async function markSubscriberBlocked(chatId: string): Promise<void> {
  try {
    await ensureTelegramSubscriberTable();
    const sql = getSql();
    await sql`
      UPDATE "TelegramSubscriber"
      SET "isBlocked" = true
      WHERE "chatId" = ${chatId} OR "telegramUserId" = ${chatId}
    `;
  } catch (err) {
    console.error('markSubscriberBlocked error:', err);
  }
}

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    from?: { id: number; username?: string; first_name?: string; last_name?: string };
    chat: { id: number };
    text?: string;
    contact?: { phone_number: string; user_id?: number };
  };
}

export async function sendTelegramMessage(payload: {
  chat_id: number | string;
  text: string;
  parse_mode?: 'HTML';
  disable_web_page_preview?: boolean;
  reply_markup?: Record<string, unknown>;
}): Promise<TelegramSendOutcome> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN غير مضبوط' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      if (res.status === 403) {
        void markSubscriberBlocked(String(payload.chat_id));
      }
      const body = await res.text().catch(() => '');
      console.error(`Telegram sendMessage failed (${res.status}):`, body.slice(0, 220));
      return { ok: false, status: res.status, error: body.slice(0, 180) || `HTTP ${res.status}` };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.error('Telegram sendMessage error:', msg);
    return { ok: false, error: msg };
  }
}

export async function sendTelegramPhoto(payload: {
  chat_id: number | string;
  photo: string;
  caption?: string;
  parse_mode?: 'HTML';
  reply_markup?: Record<string, unknown>;
}): Promise<TelegramSendOutcome> {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN غير مضبوط' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      if (res.status === 403) {
        void markSubscriberBlocked(String(payload.chat_id));
      }
      const body = await res.text().catch(() => '');
      console.error(`Telegram sendPhoto failed (${res.status}):`, body.slice(0, 220));
      return { ok: false, status: res.status, error: body.slice(0, 180) || `HTTP ${res.status}` };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.error('Telegram sendPhoto error:', msg);
    return { ok: false, error: msg };
  }
}

function buildInlineButtonMarkup(
  buttonText?: string | null,
  buttonUrl?: string | null
): Record<string, unknown> | undefined {
  const label = buttonText?.trim();
  const url = resolveAbsoluteUrl(buttonUrl);
  if (!label || !url) return undefined;
  return {
    inline_keyboard: [[{ text: label, url }]],
  };
}

function buildFormattedMessageHtml(title?: string | null, message?: string | null): string {
  const cleanTitle = title?.trim();
  const cleanBody = (message ?? '').trim();
  if (cleanTitle) {
    return `<b>${escapeTelegramHtml(cleanTitle)}</b>\n\n${escapeTelegramHtml(cleanBody)}`;
  }
  return escapeTelegramHtml(cleanBody);
}

async function sendRichTelegramToChat(params: {
  chatId: string;
  title?: string | null;
  message: string;
  imageUrl?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
}): Promise<TelegramSendOutcome> {
  const textHtml = buildFormattedMessageHtml(params.title, params.message);
  const replyMarkup = buildInlineButtonMarkup(params.buttonText, params.buttonUrl);
  const photoUrl = resolveAbsoluteUrl(params.imageUrl);

  if (photoUrl && textHtml.length <= 1020) {
    const photoRes = await sendTelegramPhoto({
      chat_id: params.chatId,
      photo: photoUrl,
      caption: textHtml,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (photoRes.ok || photoRes.status === 403) return photoRes;
    // Fallback to plain HTML message with link if photo fetch fails on Telegram side
  }

  return sendTelegramMessage({
    chat_id: params.chatId,
    text: textHtml,
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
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

// ==================== Incoming Webhook Update Handler ====================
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
  const storeName = await getStoreDisplayName();

  // Track every visitor/user who interacts with the bot (even unregistered visitors)
  await upsertTelegramSubscriber({
    telegramUserId: fromId,
    chatId,
    username: msg.from.username ?? null,
    firstName: msg.from.first_name?.trim() ?? '',
    lastName: msg.from.last_name?.trim() ?? '',
  });

  // Direct phone-number contact verification (zero codes / ciphers)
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
        text: `⚠️ تعذّر قراءة رقم الهاتف المشارك. يرجى التأكد من رقمك والمحاولة مرة أخرى أو التواصل مع إدارة متجر ${storeName}.`,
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
          `❌ هذا الرقم (${normalizedContactPhone}) غير مسجّل في متجر ${storeName}.\n\n` +
          `يرجى إنشاء حساب جديد على الموقع باستخدام نفس رقم هاتفك هذا، ثم العودة هنا ومشاركة رقمك لتفعيله فوراً.`,
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'USER_NOT_FOUND' };
    }

    if (user.status === 'SUSPENDED') {
      await sendTelegramMessage({
        chat_id: chatId,
        text: `⚠️ هذا الحساب موقوف حالياً. يرجى التواصل مع إدارة متجر ${storeName}.`,
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'ACCOUNT_SUSPENDED' };
    }

    const linkedRows = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "User"
      WHERE "telegramUserId" = ${fromId} AND "id" <> ${String(user.id)}
      LIMIT 1
    `;
    if (linkedRows.length > 0) {
      await sendTelegramMessage({
        chat_id: chatId,
        text: `❌ حساب تيليجرام هذا مرتبط مسبقاً بحساب آخر في متجر ${storeName}.`,
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'TELEGRAM_ALREADY_LINKED' };
    }

    // If user (including ADMIN) is already ACTIVE but not yet linked to Telegram, link for notifications
    if (user.status === 'ACTIVE') {
      await upsertTelegramSubscriber({
        telegramUserId: fromId,
        chatId,
        username: msg.from.username ?? null,
        firstName: msg.from.first_name?.trim() ?? '',
        lastName: msg.from.last_name?.trim() ?? '',
        userId: String(user.id),
        phone: String(user.phone),
      });

      if (!user.telegramUserId) {
        await sql`
          UPDATE "User"
          SET
            "telegramUserId" = ${fromId},
            "telegramUsername" = ${msg.from.username ?? null},
            "updatedAt" = NOW() AT TIME ZONE 'UTC'
          WHERE "id" = ${String(user.id)}
        `;
        const extra =
          user.role === 'ADMIN'
            ? ' ستصلك الآن تنبيهات الطلبات الجديدة، تنبيهات المخزون، ورموز التحقق بخطوتين تلقائياً.'
            : ' ستصلك الآن إشعارات طلباتك ورموز التحقق بخطوتين تلقائياً هنا.';
        await sendTelegramMessage({
          chat_id: chatId,
          text: `✅ تم ربط حسابك (${String(user.name)}) ببوت ${storeName} بنجاح!${extra}`,
          reply_markup: REMOVE_KEYBOARD_MARKUP,
        });
        return { handled: true, reason: 'ACTIVE_USER_LINKED' };
      }

      await sendTelegramMessage({
        chat_id: chatId,
        text: `✅ حسابك في ${storeName} مفعّل ومربوط بالفعل! يمكنك العودة إلى الموقع والمتابعة مباشرةً.`,
        reply_markup: REMOVE_KEYBOARD_MARKUP,
      });
      return { handled: true, reason: 'ALREADY_ACTIVE' };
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

    await upsertTelegramSubscriber({
      telegramUserId: fromId,
      chatId,
      username: msg.from.username ?? null,
      firstName: msg.from.first_name?.trim() ?? '',
      lastName: msg.from.last_name?.trim() ?? '',
      userId: String(user.id),
      phone: String(user.phone),
    });

    await sendTelegramMessage({
      chat_id: chatId,
      text:
        `✅ تم التحقق من رقمك وتفعيل حسابك في متجر ${storeName} بنجاح!\n\n` +
        `ارجع الآن إلى الموقع، وستتحدث الصفحة تلقائياً خلال لحظات. كما ستصلك إشعارات طلباتك ورموز التحقق هنا.`,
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
  const greeting = firstName ? `مرحباً ${firstName} 🌿` : `مرحباً بك في بوت متجر ${storeName} 🌿`;

  await sendTelegramMessage({
    chat_id: chatId,
    text:
      `${greeting}\n\n` +
      `لتفعيل حسابك في متجر ${storeName} تلقائياً واستلام إشعارات طلباتك، اضغط على زر «مشاركة رقم هاتفي» بالأسفل للتحقق من رقمك المسجّل في الموقع.`,
    reply_markup: CONTACT_REQUEST_MARKUP,
  });

  return { handled: true, reason: 'CONTACT_REQUESTED' };
}

// ==================== Notification Settings & Recipients ====================
export interface TelegramNotificationSettings {
  telegramAdminChatId: string;
  telegramNotifyCustomerOrders: boolean;
  telegramNotifyAdminNewOrders: boolean;
  telegramNotifyAdminLowStock: boolean;
  migrationApplied: boolean;
}

export async function getTelegramNotificationSettings(): Promise<TelegramNotificationSettings> {
  const sql = getSql();
  try {
    const rows = await sql<Row[]>`
      SELECT
        "telegramAdminChatId",
        "telegramNotifyCustomerOrders",
        "telegramNotifyAdminNewOrders",
        "telegramNotifyAdminLowStock"
      FROM "SiteSettings"
      WHERE "id" = 1
      LIMIT 1
    `;
    const r = rows[0];
    return {
      telegramAdminChatId: String(r?.telegramAdminChatId ?? ''),
      telegramNotifyCustomerOrders: r ? Boolean(r.telegramNotifyCustomerOrders) : true,
      telegramNotifyAdminNewOrders: r ? Boolean(r.telegramNotifyAdminNewOrders) : true,
      telegramNotifyAdminLowStock: r ? Boolean(r.telegramNotifyAdminLowStock) : true,
      migrationApplied: true,
    };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return {
        telegramAdminChatId: '',
        telegramNotifyCustomerOrders: true,
        telegramNotifyAdminNewOrders: true,
        telegramNotifyAdminLowStock: true,
        migrationApplied: false,
      };
    }
    throw err;
  }
}

async function resolveAdminChatIds(settings: TelegramNotificationSettings): Promise<string[]> {
  const ids = new Set<string>();
  const env = getEnv();
  if (settings.telegramAdminChatId.trim()) ids.add(settings.telegramAdminChatId.trim());
  if (env.TELEGRAM_ADMIN_CHAT_ID.trim()) ids.add(env.TELEGRAM_ADMIN_CHAT_ID.trim());

  const sql = getSql();
  const adminRows = await sql<Array<{ telegramUserId: string | null }>>`
    SELECT "telegramUserId"
    FROM "User"
    WHERE "role" = 'ADMIN' AND "telegramUserId" IS NOT NULL AND "telegramUserId" <> ''
  `;
  for (const row of adminRows) {
    if (row.telegramUserId) ids.add(row.telegramUserId);
  }
  return Array.from(ids);
}

async function getCustomerTelegramChatId(orderId: string): Promise<string | null> {
  const sql = getSql();
  const rows = await sql<Array<{ telegramUserId: string | null }>>`
    SELECT u."telegramUserId"
    FROM "Order" o
    INNER JOIN "User" u ON u."id" = o."userId"
    WHERE o."id" = ${orderId} AND u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
    LIMIT 1
  `;
  return rows[0]?.telegramUserId ?? null;
}

// ==================== Automated Order & Inventory Notifications ====================
export interface OrderNotificationPayload {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  cityNameSnapshot: string;
  totalYer: number;
  totalSarSnapshot: number;
  paymentMethodNameSnapshot: string;
  status: OrderStatus;
  items?: Array<{ productNameAr: string; variantLabelAr?: string | null; quantity: number }>;
}

export async function notifyCustomerOrderCreated(order: OrderNotificationPayload): Promise<void> {
  try {
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const settings = await getTelegramNotificationSettings();
    if (!settings.telegramNotifyCustomerOrders) return;

    const chatId = await getCustomerTelegramChatId(order.id);
    if (!chatId) return;

    const trackUrl = `${getStoreBaseUrl()}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
    const itemsSummary = (order.items ?? [])
      .slice(0, 6)
      .map(
        (i) =>
          `• ${escapeTelegramHtml(i.productNameAr)}${i.variantLabelAr ? ` (${escapeTelegramHtml(i.variantLabelAr)})` : ''} × ${i.quantity}`
      )
      .join('\n');

    const text =
      `🛍 <b>تم استلام طلبك بنجاح!</b>\n\n` +
      `رقم الطلب: <code>${escapeTelegramHtml(order.orderNumber)}</code>\n` +
      `الإجمالي: <b>${escapeTelegramHtml(formatYer(order.totalYer))}</b>` +
      (order.totalSarSnapshot ? ` (${order.totalSarSnapshot} ر.س)` : '') +
      `\nالمدينة: ${escapeTelegramHtml(order.cityNameSnapshot)}\n` +
      `الحالة: ⏳ ${escapeTelegramHtml(ORDER_STATUS_LABELS[order.status] ?? order.status)}\n` +
      (itemsSummary ? `\n<b>المنتجات:</b>\n${itemsSummary}\n` : '') +
      `\nسنراجع إيصال التحويل ونبلغك فوراً بأي تحديث.`;

    await sendTelegramMessage({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [[{ text: '📦 تتبع طلبي', url: trackUrl }]],
      },
    });
  } catch (err) {
    console.error('notifyCustomerOrderCreated failed:', err);
  }
}

export async function notifyCustomerOrderStatusChanged(
  order: OrderNotificationPayload,
  newStatus: OrderStatus,
  note?: string
): Promise<void> {
  try {
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const settings = await getTelegramNotificationSettings();
    if (!settings.telegramNotifyCustomerOrders) return;

    const chatId = await getCustomerTelegramChatId(order.id);
    if (!chatId) return;

    const statusMeta: Record<OrderStatus, { icon: string; headline: string }> = {
      PENDING_PAYMENT_REVIEW: { icon: '⏳', headline: 'طلبك قيد مراجعة الإيصال' },
      RECEIPT_REJECTED_RETRY: { icon: '⚠️', headline: 'يرجى إعادة رفع إيصال التحويل' },
      CONFIRMED: { icon: '✅', headline: 'تم تأكيد الدفع واعتماد طلبك' },
      PREPARING: { icon: '📦', headline: 'جارٍ تجهيز وتغليف طلبك' },
      SHIPPED: { icon: '🚚', headline: 'تم شحن طلبك وهو في طريقه إليك' },
      DELIVERED: { icon: '🎉', headline: 'تم تسليم طلبك بنجاح — نتمنى لك تجربة رائعة!' },
      CANCELLED: { icon: '❌', headline: 'تم إلغاء الطلب' },
    };

    const meta = statusMeta[newStatus] ?? { icon: '🔔', headline: 'تحديث جديد على طلبك' };
    const cleanNote = note?.trim();
    const storeName = await getStoreDisplayName();
    const baseUrl = getStoreBaseUrl();
    const trackUrl = `${baseUrl}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
    const invoiceUrl = `${baseUrl}/orders/${encodeURIComponent(order.orderNumber)}/invoice`;
    const showInvoiceButton = ['CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED'].includes(newStatus);

    const text =
      `${meta.icon} <b>${escapeTelegramHtml(meta.headline)}</b>\n\n` +
      `رقم الطلب: <code>${escapeTelegramHtml(order.orderNumber)}</code>\n` +
      `الحالة الحالية: <b>${escapeTelegramHtml(ORDER_STATUS_LABELS[newStatus] ?? newStatus)}</b>\n` +
      `الإجمالي: ${escapeTelegramHtml(formatYer(order.totalYer))}\n` +
      (cleanNote ? `\n📝 <b>ملاحظة:</b> ${escapeTelegramHtml(cleanNote)}\n` : '') +
      `\nشكراً لتسوقك من متجر ${escapeTelegramHtml(storeName)} 🌿`;

    const inlineRows: Array<Array<{ text: string; url: string }>> = [
      [{ text: newStatus === 'RECEIPT_REJECTED_RETRY' ? '🔄 إعادة رفع الإيصال' : '📦 عرض حالة الطلب', url: trackUrl }],
    ];
    if (showInvoiceButton) {
      inlineRows.push([{ text: '🧾 عرض / تحميل الفاتورة', url: invoiceUrl }]);
    }

    await sendTelegramMessage({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: inlineRows },
    });
  } catch (err) {
    console.error('notifyCustomerOrderStatusChanged failed:', err);
  }
}

export async function notifyAdminNewOrder(order: OrderNotificationPayload): Promise<void> {
  try {
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const settings = await getTelegramNotificationSettings();
    if (!settings.telegramNotifyAdminNewOrders) return;

    const adminChatIds = await resolveAdminChatIds(settings);
    if (adminChatIds.length === 0) return;

    const storeName = await getStoreDisplayName();
    const itemsSummary = (order.items ?? [])
      .slice(0, 6)
      .map(
        (i) =>
          `• ${escapeTelegramHtml(i.productNameAr)}${i.variantLabelAr ? ` (${escapeTelegramHtml(i.variantLabelAr)})` : ''} × ${i.quantity}`
      )
      .join('\n');

    const text =
      `🔔 <b>طلب جديد في متجر ${escapeTelegramHtml(storeName)}!</b>\n\n` +
      `رقم الطلب: <code>${escapeTelegramHtml(order.orderNumber)}</code>\n` +
      `العميل: <b>${escapeTelegramHtml(order.customerName)}</b>\n` +
      `الهاتف: <code>${escapeTelegramHtml(order.customerPhone)}</code>\n` +
      `المدينة: ${escapeTelegramHtml(order.cityNameSnapshot)}\n` +
      `الدفع: ${escapeTelegramHtml(order.paymentMethodNameSnapshot)}\n` +
      `الإجمالي: <b>${escapeTelegramHtml(formatYer(order.totalYer))}</b>` +
      (order.totalSarSnapshot ? ` (${order.totalSarSnapshot} ر.س)` : '') +
      (itemsSummary ? `\n\n<b>الأصناف:</b>\n${itemsSummary}` : '') +
      `\n\nيرجى مراجعة إيصال التحويل من لوحة التحكم.`;

    await Promise.allSettled(
      adminChatIds.map((chatId) =>
        sendTelegramMessage({ chat_id: chatId, text, parse_mode: 'HTML' })
      )
    );
  } catch (err) {
    console.error('notifyAdminNewOrder failed:', err);
  }
}

export async function notifyAdminReceiptReuploaded(order: OrderNotificationPayload): Promise<void> {
  try {
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const settings = await getTelegramNotificationSettings();
    if (!settings.telegramNotifyAdminNewOrders) return;

    const adminChatIds = await resolveAdminChatIds(settings);
    if (adminChatIds.length === 0) return;

    const text =
      `🔄 <b>إعادة رفع إيصال تحويل</b>\n\n` +
      `رقم الطلب: <code>${escapeTelegramHtml(order.orderNumber)}</code>\n` +
      `العميل: <b>${escapeTelegramHtml(order.customerName)}</b> (${escapeTelegramHtml(order.customerPhone)})\n` +
      `الإجمالي: <b>${escapeTelegramHtml(formatYer(order.totalYer))}</b>\n\n` +
      `الإيصال الجديد جاهز للمراجعة في لوحة التحكم.`;

    await Promise.allSettled(
      adminChatIds.map((chatId) =>
        sendTelegramMessage({ chat_id: chatId, text, parse_mode: 'HTML' })
      )
    );
  } catch (err) {
    console.error('notifyAdminReceiptReuploaded failed:', err);
  }
}

export async function notifyAdminLowStock(
  items: Array<{ nameAr: string; variantLabelAr?: string | null; remaining: number }>
): Promise<void> {
  try {
    if (items.length === 0) return;
    const env = getEnv();
    if (!env.TELEGRAM_BOT_TOKEN) return;
    const settings = await getTelegramNotificationSettings();
    if (!settings.telegramNotifyAdminLowStock) return;

    const adminChatIds = await resolveAdminChatIds(settings);
    if (adminChatIds.length === 0) return;

    const lines = items
      .slice(0, 10)
      .map((item) => {
        const name = item.variantLabelAr
          ? `${item.nameAr} (${item.variantLabelAr})`
          : item.nameAr;
        const badge = item.remaining <= 0 ? 'نافد' : `${item.remaining} متبقي`;
        return `• ${escapeTelegramHtml(name)} — <b>${badge}</b>`;
      })
      .join('\n');

    const text =
      `⚠️ <b>تنبيه انخفاض المخزون</b>\n\n` +
      `${lines}\n\n` +
      `راجع قسم المنتجات لتحديث الكميات.`;

    await Promise.allSettled(
      adminChatIds.map((chatId) =>
        sendTelegramMessage({ chat_id: chatId, text, parse_mode: 'HTML' })
      )
    );
  } catch (err) {
    console.error('notifyAdminLowStock failed:', err);
  }
}

// ==================== Admin Telegram Broadcast & Direct Center ====================
export async function getTelegramOverview() {
  const sql = getSql();
  const env = getEnv();
  const settings = await getTelegramNotificationSettings();
  await ensureTelegramSubscriberTable();

  const [linkedRows, adminLinkedRows, botAllRecipients, botVisitorRecipients, blockedRows, quickProductRows] =
    await Promise.all([
      sql<Row[]>`
        SELECT
          u."id",
          u."name",
          u."phone",
          u."status",
          u."telegramUserId",
          u."telegramUsername",
          (SELECT COUNT(*)::int FROM "Order" o WHERE o."userId" = u."id") AS "ordersCount"
        FROM "User" u
        WHERE u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
          AND u."role" = 'CUSTOMER'
        ORDER BY u."updatedAt" DESC
      `,
      sql<Array<{ count: string }>>`
        SELECT COUNT(*)::text AS count
        FROM "User"
        WHERE "role" = 'ADMIN' AND "telegramUserId" IS NOT NULL AND "telegramUserId" <> ''
      `,
      queryBroadcastRecipients('BOT_ALL'),
      queryBroadcastRecipients('BOT_VISITORS'),
      sql<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS count
        FROM "TelegramSubscriber"
        WHERE "isBlocked" = true
      `,
      sql<Row[]>`
        SELECT
          p."id",
          p."nameAr",
          p."slug",
          p."priceYer",
          (
            SELECT pi."url"
            FROM "ProductImage" pi
            WHERE pi."productId" = p."id"
            ORDER BY pi."isPrimary" DESC, pi."sortOrder" ASC
            LIMIT 1
          ) AS "primaryImageUrl"
        FROM "Product" p
        WHERE p."isActive" = true
        ORDER BY p."isFeatured" DESC, p."createdAt" DESC
        LIMIT 30
      `,
    ]);

  let campaigns: Array<{
    id: string;
    type: string;
    audience: string;
    targetUserId: string | null;
    title: string;
    message: string;
    imageUrl: string | null;
    buttonText: string | null;
    buttonUrl: string | null;
    totalRecipients: number;
    sentCount: number;
    failedCount: number;
    createdAt: string;
  }> = [];
  let migrationRequired = !settings.migrationApplied;

  try {
    const campaignRows = await sql<Row[]>`
      SELECT * FROM "TelegramCampaign"
      ORDER BY "createdAt" DESC
      LIMIT 30
    `;
    campaigns = campaignRows.map((c) => ({
      id: String(c.id),
      type: String(c.type),
      audience: String(c.audience),
      targetUserId: c.targetUserId ? String(c.targetUserId) : null,
      title: String(c.title ?? ''),
      message: String(c.message ?? ''),
      imageUrl: c.imageUrl ? String(c.imageUrl) : null,
      buttonText: c.buttonText ? String(c.buttonText) : null,
      buttonUrl: c.buttonUrl ? String(c.buttonUrl) : null,
      totalRecipients: Number(c.totalRecipients ?? 0),
      sentCount: Number(c.sentCount ?? 0),
      failedCount: Number(c.failedCount ?? 0),
      createdAt: toIso(c.createdAt as Date | string) ?? new Date().toISOString(),
    }));
  } catch (err) {
    if (isMissingSchemaError(err)) {
      migrationRequired = true;
    } else {
      throw err;
    }
  }

  const linkedCustomers = linkedRows.map((u) => ({
    id: String(u.id),
    name: String(u.name),
    phone: String(u.phone),
    status: String(u.status),
    telegramUsername: u.telegramUsername ? String(u.telegramUsername) : null,
    ordersCount: Number(u.ordersCount ?? 0),
  }));

  const quickProducts = quickProductRows.map((p) => ({
    id: String(p.id),
    nameAr: String(p.nameAr),
    slug: String(p.slug),
    priceYer: Number(p.priceYer ?? 0),
    primaryImageUrl: p.primaryImageUrl ? String(p.primaryImageUrl) : null,
  }));

  const linkedActiveCount = linkedCustomers.filter((u) => u.status === 'ACTIVE').length;
  const linkedBuyersCount = linkedCustomers.filter((u) => u.ordersCount > 0).length;
  const totalMessagesSent = campaigns.reduce((sum, c) => sum + c.sentCount, 0);

  return {
    botConfigured: Boolean(env.TELEGRAM_BOT_TOKEN),
    webhookEnabled: env.TELEGRAM_MODE === 'webhook',
    botUsername: env.TELEGRAM_BOT_USERNAME || null,
    envAdminChatIdConfigured: Boolean(env.TELEGRAM_ADMIN_CHAT_ID),
    linkedAdminsCount: Number(adminLinkedRows[0]?.count ?? 0),
    migrationRequired,
    stats: {
      botAllCount: botAllRecipients.length,
      botVisitorsCount: botVisitorRecipients.length,
      blockedCount: Number(blockedRows[0]?.count ?? 0),
      linkedAllCount: linkedCustomers.length,
      linkedActiveCount,
      linkedBuyersCount,
      campaignsCount: campaigns.length,
      totalMessagesSent,
    },
    settings: {
      telegramAdminChatId: settings.telegramAdminChatId,
      telegramNotifyCustomerOrders: settings.telegramNotifyCustomerOrders,
      telegramNotifyAdminNewOrders: settings.telegramNotifyAdminNewOrders,
      telegramNotifyAdminLowStock: settings.telegramNotifyAdminLowStock,
    },
    linkedCustomers,
    quickProducts,
    campaigns,
  };
}

export async function updateTelegramSettings(input: TelegramSettingsInput) {
  const sql = getSql();
  try {
    await sql`
      UPDATE "SiteSettings"
      SET
        "telegramAdminChatId" = ${input.telegramAdminChatId},
        "telegramNotifyCustomerOrders" = ${input.telegramNotifyCustomerOrders},
        "telegramNotifyAdminNewOrders" = ${input.telegramNotifyAdminNewOrders},
        "telegramNotifyAdminLowStock" = ${input.telegramNotifyAdminLowStock},
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1
    `;
    return {
      telegramAdminChatId: input.telegramAdminChatId,
      telegramNotifyCustomerOrders: input.telegramNotifyCustomerOrders,
      telegramNotifyAdminNewOrders: input.telegramNotifyAdminNewOrders,
      telegramNotifyAdminLowStock: input.telegramNotifyAdminLowStock,
    };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      throw new AppError(
        409,
        'يرجى تشغيل ملف الهجرة 0004_telegram_notifications.sql في Supabase أولاً لحفظ إعدادات تيليجرام.',
        'MIGRATION_REQUIRED'
      );
    }
    throw err;
  }
}

export async function sendAdminTestTelegramMessage() {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new AppError(400, 'TELEGRAM_BOT_TOKEN غير مهيأ في متغيرات Supabase.', 'BOT_NOT_CONFIGURED');
  }

  const settings = await getTelegramNotificationSettings();
  const adminChatIds = await resolveAdminChatIds(settings);
  if (adminChatIds.length === 0) {
    throw new AppError(
      400,
      'لا يوجد مستلم لتنبيهات الإدارة بعد. أدخل معرّف محادثة الإدارة (Chat ID) أو شارك رقم حساب الأدمن مع البوت.',
      'NO_ADMIN_RECIPIENT'
    );
  }

  const storeName = await getStoreDisplayName();
  const text =
    `✅ <b>اختبار تنبيهات إدارة ${escapeTelegramHtml(storeName)}</b>\n\n` +
    `تم ربط بوت تيليجرام بنجاح! ستصلك هنا تنبيهات الطلبات الجديدة، إعادة رفع الإيصالات، وانخفاض المخزون.`;

  const results = await Promise.all(
    adminChatIds.map((chatId) =>
      sendTelegramMessage({ chat_id: chatId, text, parse_mode: 'HTML' })
    )
  );
  const sentCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - sentCount;

  if (sentCount === 0) {
    throw new AppError(
      502,
      `تعذّر تسليم رسالة الاختبار (${results[0]?.error || 'خطأ غير معروف'}). تأكد من بدء محادثة مع البوت وصحة Chat ID.`,
      'TELEGRAM_SEND_FAILED'
    );
  }

  return { sentCount, failedCount, totalRecipients: results.length };
}

async function queryBroadcastRecipients(audience: TelegramAudience): Promise<Array<{ id: string; telegramUserId: string }>> {
  const sql = getSql();
  await ensureTelegramSubscriberTable();

  if (audience === 'BOT_ALL') {
    const [subscriberRows, linkedCustomerRows] = await Promise.all([
      sql<Array<{ id: string; chatId: string }>>`
        SELECT s."telegramUserId" AS "id", s."chatId"
        FROM "TelegramSubscriber" s
        WHERE s."isBlocked" = false
          AND s."chatId" IS NOT NULL AND s."chatId" <> ''
          AND NOT EXISTS (
            SELECT 1 FROM "User" a
            WHERE a."role" = 'ADMIN'
              AND (a."id" = s."userId" OR a."telegramUserId" = s."telegramUserId" OR a."telegramUserId" = s."chatId")
          )
      `,
      sql<Array<{ id: string; telegramUserId: string }>>`
        SELECT u."id", u."telegramUserId"
        FROM "User" u
        WHERE u."role" = 'CUSTOMER'
          AND u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
          AND NOT EXISTS (
            SELECT 1 FROM "TelegramSubscriber" ts
            WHERE (ts."telegramUserId" = u."telegramUserId" OR ts."chatId" = u."telegramUserId")
              AND ts."isBlocked" = true
          )
      `,
    ]);

    const dedup = new Map<string, { id: string; telegramUserId: string }>();
    for (const s of subscriberRows) {
      if (s.chatId && !dedup.has(s.chatId)) {
        dedup.set(s.chatId, { id: s.id, telegramUserId: s.chatId });
      }
    }
    for (const u of linkedCustomerRows) {
      if (u.telegramUserId && !dedup.has(u.telegramUserId)) {
        dedup.set(u.telegramUserId, { id: u.id, telegramUserId: u.telegramUserId });
      }
    }
    return Array.from(dedup.values());
  }

  if (audience === 'BOT_VISITORS') {
    return sql<Array<{ id: string; telegramUserId: string }>>`
      SELECT s."telegramUserId" AS "id", s."chatId" AS "telegramUserId"
      FROM "TelegramSubscriber" s
      WHERE s."isBlocked" = false
        AND s."chatId" IS NOT NULL AND s."chatId" <> ''
        AND s."userId" IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM "User" u
          WHERE u."telegramUserId" = s."telegramUserId" OR u."telegramUserId" = s."chatId"
        )
    `;
  }

  if (audience === 'LINKED_ACTIVE') {
    return sql<Array<{ id: string; telegramUserId: string }>>`
      SELECT u."id", u."telegramUserId"
      FROM "User" u
      WHERE u."role" = 'CUSTOMER' AND u."status" = 'ACTIVE'
        AND u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
        AND NOT EXISTS (
          SELECT 1 FROM "TelegramSubscriber" ts
          WHERE (ts."telegramUserId" = u."telegramUserId" OR ts."chatId" = u."telegramUserId")
            AND ts."isBlocked" = true
        )
    `;
  }

  if (audience === 'LINKED_BUYERS') {
    return sql<Array<{ id: string; telegramUserId: string }>>`
      SELECT DISTINCT u."id", u."telegramUserId"
      FROM "User" u
      INNER JOIN "Order" o ON o."userId" = u."id"
      WHERE u."role" = 'CUSTOMER'
        AND u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
        AND NOT EXISTS (
          SELECT 1 FROM "TelegramSubscriber" ts
          WHERE (ts."telegramUserId" = u."telegramUserId" OR ts."chatId" = u."telegramUserId")
            AND ts."isBlocked" = true
        )
    `;
  }

  return sql<Array<{ id: string; telegramUserId: string }>>`
    SELECT u."id", u."telegramUserId"
    FROM "User" u
    WHERE u."role" = 'CUSTOMER'
      AND u."telegramUserId" IS NOT NULL AND u."telegramUserId" <> ''
      AND NOT EXISTS (
        SELECT 1 FROM "TelegramSubscriber" ts
        WHERE (ts."telegramUserId" = u."telegramUserId" OR ts."chatId" = u."telegramUserId")
          AND ts."isBlocked" = true
      )
  `;
}

async function recordCampaign(entry: {
  type: 'BROADCAST' | 'DIRECT';
  audience: string;
  targetUserId: string | null;
  title: string;
  message: string;
  imageUrl: string | null;
  buttonText: string | null;
  buttonUrl: string | null;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  createdById: string;
}): Promise<boolean> {
  const sql = getSql();
  try {
    await sql`
      INSERT INTO "TelegramCampaign" (
        "id", "type", "audience", "targetUserId", "title", "message",
        "imageUrl", "buttonText", "buttonUrl", "totalRecipients",
        "sentCount", "failedCount", "createdById", "createdAt"
      ) VALUES (
        ${newId()}, ${entry.type}, ${entry.audience}, ${entry.targetUserId},
        ${entry.title}, ${entry.message}, ${entry.imageUrl}, ${entry.buttonText},
        ${entry.buttonUrl}, ${entry.totalRecipients}, ${entry.sentCount},
        ${entry.failedCount}, ${entry.createdById}, NOW() AT TIME ZONE 'UTC'
      )
    `;
    return true;
  } catch (err) {
    if (isMissingSchemaError(err)) return false;
    console.error('recordCampaign error:', err);
    return false;
  }
}

export async function sendTelegramBroadcast(
  input: TelegramBroadcastInput,
  adminUserId: string
) {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new AppError(400, 'TELEGRAM_BOT_TOKEN غير مهيأ في متغيرات Supabase.', 'BOT_NOT_CONFIGURED');
  }

  const recipients = await queryBroadcastRecipients(input.audience);
  if (recipients.length === 0) {
    throw new AppError(400, 'لا يوجد عملاء مربوطون بتيليجرام ضمن هذه الشريحة حالياً.', 'NO_RECIPIENTS');
  }

  const BATCH_SIZE = 15;
  let sentCount = 0;
  let failedCount = 0;

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = recipients.slice(i, i + BATCH_SIZE);
    const outcomes = await Promise.all(
      batch.map((r) =>
        sendRichTelegramToChat({
          chatId: r.telegramUserId,
          title: input.title,
          message: input.message,
          imageUrl: input.imageUrl,
          buttonText: input.buttonText,
          buttonUrl: input.buttonUrl,
        })
      )
    );
    for (const o of outcomes) {
      if (o.ok) sentCount += 1;
      else failedCount += 1;
    }
    if (i + BATCH_SIZE < recipients.length) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  const savedToHistory = await recordCampaign({
    type: 'BROADCAST',
    audience: input.audience,
    targetUserId: null,
    title: input.title ?? '',
    message: input.message,
    imageUrl: input.imageUrl?.trim() || null,
    buttonText: input.buttonText?.trim() || null,
    buttonUrl: input.buttonUrl?.trim() || null,
    totalRecipients: recipients.length,
    sentCount,
    failedCount,
    createdById: adminUserId,
  });

  return {
    totalRecipients: recipients.length,
    sentCount,
    failedCount,
    savedToHistory,
  };
}

export async function sendDirectTelegramMessage(
  input: TelegramDirectMessageInput,
  adminUserId: string
) {
  const env = getEnv();
  if (!env.TELEGRAM_BOT_TOKEN) {
    throw new AppError(400, 'TELEGRAM_BOT_TOKEN غير مهيأ في متغيرات Supabase.', 'BOT_NOT_CONFIGURED');
  }

  const sql = getSql();
  const rows = await sql<Row[]>`
    SELECT "id", "name", "telegramUserId"
    FROM "User"
    WHERE "id" = ${input.userId}
    LIMIT 1
  `;
  const target = rows[0];
  if (!target) {
    throw new AppError(404, 'العميل غير موجود', 'NOT_FOUND');
  }
  const chatId = target.telegramUserId ? String(target.telegramUserId) : '';
  if (!chatId) {
    throw new AppError(400, 'هذا العميل غير مرتبط ببوت تيليجرام بعد.', 'TELEGRAM_NOT_LINKED');
  }

  const outcome = await sendRichTelegramToChat({
    chatId,
    title: input.title,
    message: input.message,
    buttonText: input.buttonText,
    buttonUrl: input.buttonUrl,
  });

  const savedToHistory = await recordCampaign({
    type: 'DIRECT',
    audience: `USER:${String(target.name)}`,
    targetUserId: String(target.id),
    title: input.title ?? '',
    message: input.message,
    imageUrl: null,
    buttonText: input.buttonText?.trim() || null,
    buttonUrl: input.buttonUrl?.trim() || null,
    totalRecipients: 1,
    sentCount: outcome.ok ? 1 : 0,
    failedCount: outcome.ok ? 0 : 1,
    createdById: adminUserId,
  });

  if (!outcome.ok) {
    throw new AppError(
      502,
      `تعذّر إرسال الرسالة إلى العميل (${outcome.error || 'قد يكون العميل أوقف البوت'}).`,
      'TELEGRAM_SEND_FAILED'
    );
  }

  return {
    totalRecipients: 1,
    sentCount: 1,
    failedCount: 0,
    savedToHistory,
  };
}

// ==================== Login 2FA OTP via Telegram ====================
const OTP_TTL_SECONDS = 5 * 60;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

let loginOtpTablePromise: Promise<void> | null = null;

async function ensureLoginOtpTable(): Promise<void> {
  if (!loginOtpTablePromise) {
    loginOtpTablePromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS "LoginOtpChallenge" (
          "id" TEXT NOT NULL,
          "userId" TEXT NOT NULL,
          "codeHash" TEXT NOT NULL,
          "telegramChatId" TEXT NOT NULL,
          "attempts" INTEGER NOT NULL DEFAULT 0,
          "maxAttempts" INTEGER NOT NULL DEFAULT 5,
          "expiresAt" TIMESTAMP(3) NOT NULL,
          "lastSentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "consumedAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

          CONSTRAINT "LoginOtpChallenge_pkey" PRIMARY KEY ("id"),
          CONSTRAINT "LoginOtpChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS "LoginOtpChallenge_userId_createdAt_idx"
        ON "LoginOtpChallenge" ("userId", "createdAt" DESC)
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS "LoginOtpChallenge_expiresAt_idx"
        ON "LoginOtpChallenge" ("expiresAt")
      `;
      await sql`
        ALTER TABLE "LoginOtpChallenge" ENABLE ROW LEVEL SECURITY
      `;
    })().catch((err) => {
      loginOtpTablePromise = null;
      console.error('ensureLoginOtpTable failed:', err);
      throw err;
    });
  }
  return loginOtpTablePromise;
}

function generate6DigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(100_000 + (buf[0] % 900_000));
}

async function hashOtpCode(challengeId: string, code: string): Promise<string> {
  const env = getEnv();
  const data = new TextEncoder().encode(`${env.JWT_SECRET}:${challengeId}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export type Login2faResult =
  | { required: false; warning?: string }
  | { required: true; challengeId: string; expiresInSeconds: number; resendAfterSeconds: number };

export async function createAndSendLogin2faChallenge(user: {
  id: string;
  name: string;
  phone: string;
  role: 'ADMIN' | 'CUSTOMER';
  status: string;
  telegramUserId: string | null;
}): Promise<Login2faResult> {
  const env = getEnv();

  if (!env.TELEGRAM_BOT_TOKEN) {
    if (user.role === 'ADMIN') {
      return {
        required: false,
        warning: 'بوت تيليجرام غير مفعّل في الخادم؛ لم يُطلب التحقق بخطوتين.',
      };
    }
    return { required: false };
  }

  // Pending customers must complete activation first
  if (user.role === 'CUSTOMER' && user.status !== 'ACTIVE') {
    return { required: false };
  }

  let targetChatId: string | null = user.telegramUserId?.trim() || null;
  if (!targetChatId && user.role === 'ADMIN') {
    const notifSettings = await getTelegramNotificationSettings();
    const adminIds = await resolveAdminChatIds(notifSettings);
    targetChatId = adminIds[0] ?? null;
  }

  if (!targetChatId) {
    if (user.role === 'ADMIN') {
      return {
        required: false,
        warning:
          'لم يتم ربط تيليجرام الإدارة بعد — اربط حسابك من صفحة «رسائل وبث تيليجرام» لتفعيل التحقق بخطوتين.',
      };
    }
    return { required: false };
  }

  await ensureLoginOtpTable();
  const sql = getSql();
  const challengeId = newId();
  const code = generate6DigitOtp();
  const codeHash = await hashOtpCode(challengeId, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);
  const storeName = await getStoreDisplayName();

  // Invalidate previous unconsumed challenges for this user
  await sql`
    UPDATE "LoginOtpChallenge"
    SET "consumedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "userId" = ${user.id} AND "consumedAt" IS NULL
  `;

  await sql`
    INSERT INTO "LoginOtpChallenge" (
      "id", "userId", "codeHash", "telegramChatId", "attempts", "maxAttempts",
      "expiresAt", "lastSentAt", "createdAt"
    ) VALUES (
      ${challengeId}, ${user.id}, ${codeHash}, ${targetChatId}, 0, ${OTP_MAX_ATTEMPTS},
      ${expiresAt.toISOString()}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
    )
  `;

  const roleLabel = user.role === 'ADMIN' ? 'لوحة الإدارة' : 'حسابك';
  const text =
    `🔐 <b>رمز التحقق لتسجيل الدخول — ${escapeTelegramHtml(storeName)}</b>\n\n` +
    `مرحباً ${escapeTelegramHtml(user.name)}،\n` +
    `تم طلب تسجيل الدخول إلى ${roleLabel}. رمز التحقق الخاص بك هو:\n\n` +
    `<code>${code}</code>\n\n` +
    `⏱ صالح لمدة <b>5 دقائق</b>. لا تشارك هذا الرمز مع أي شخص.`;

  const outcome = await sendTelegramMessage({
    chat_id: targetChatId,
    text,
    parse_mode: 'HTML',
  });

  if (!outcome.ok) {
    await sql`DELETE FROM "LoginOtpChallenge" WHERE "id" = ${challengeId}`.catch(() => undefined);
    if (user.role === 'ADMIN') {
      return {
        required: false,
        warning:
          'تعذّر إرسال كود التحقق إلى تيليجرام حالياً؛ تم السماح بالدخول مؤقتاً. تأكد من فتح البوت وصحة معرّف الإدارة.',
      };
    }
    throw new AppError(
      502,
      'تعذّر إرسال كود التحقق إلى تيليجرام. تأكد من عدم حظر البوت ثم أعد المحاولة.',
      'TELEGRAM_OTP_SEND_FAILED'
    );
  }

  return {
    required: true,
    challengeId,
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifyLogin2faChallenge(challengeId: string, code: string): Promise<string> {
  await ensureLoginOtpTable();
  const sql = getSql();
  const rows = await sql<Row[]>`
    SELECT * FROM "LoginOtpChallenge" WHERE "id" = ${challengeId} LIMIT 1
  `;
  const row = rows[0];
  if (!row || row.consumedAt) {
    throw new AppError(400, 'جلسة التحقق غير صالحة أو مستخدمة مسبقاً. أعد تسجيل الدخول.', 'OTP_INVALID');
  }

  const expiresAt = new Date(String(row.expiresAt)).getTime();
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    await sql`
      UPDATE "LoginOtpChallenge" SET "consumedAt" = NOW() AT TIME ZONE 'UTC' WHERE "id" = ${challengeId}
    `;
    throw new AppError(400, 'انتهت صلاحية كود التحقق. أعد إرسال كود جديد.', 'OTP_EXPIRED');
  }

  const attempts = Number(row.attempts ?? 0);
  const maxAttempts = Number(row.maxAttempts ?? OTP_MAX_ATTEMPTS);
  if (attempts >= maxAttempts) {
    await sql`
      UPDATE "LoginOtpChallenge" SET "consumedAt" = NOW() AT TIME ZONE 'UTC' WHERE "id" = ${challengeId}
    `;
    throw new AppError(429, 'تجاوزت عدد المحاولات المسموح بها. أعد تسجيل الدخول لطلب كود جديد.', 'OTP_LOCKED');
  }

  const expectedHash = String(row.codeHash);
  const providedHash = await hashOtpCode(challengeId, code);
  if (!timingSafeEqualStr(expectedHash, providedHash)) {
    const nextAttempts = attempts + 1;
    await sql`
      UPDATE "LoginOtpChallenge"
      SET
        "attempts" = ${nextAttempts},
        "consumedAt" = ${nextAttempts >= maxAttempts ? new Date().toISOString() : null}
      WHERE "id" = ${challengeId}
    `;
    const remaining = Math.max(0, maxAttempts - nextAttempts);
    if (remaining === 0) {
      throw new AppError(429, 'تجاوزت عدد المحاولات المسموح بها. أعد تسجيل الدخول لطلب كود جديد.', 'OTP_LOCKED');
    }
    throw new AppError(
      401,
      `كود التحقق غير صحيح. المحاولات المتبقية: ${remaining}`,
      'OTP_WRONG_CODE'
    );
  }

  await sql`
    UPDATE "LoginOtpChallenge"
    SET "consumedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${challengeId}
  `;

  return String(row.userId);
}

export async function resendLogin2faChallenge(challengeId: string): Promise<{
  expiresInSeconds: number;
  resendAfterSeconds: number;
}> {
  await ensureLoginOtpTable();
  const sql = getSql();
  const rows = await sql<Row[]>`
    SELECT c.*, u."name" AS "userName", u."role" AS "userRole"
    FROM "LoginOtpChallenge" c
    INNER JOIN "User" u ON u."id" = c."userId"
    WHERE c."id" = ${challengeId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || row.consumedAt) {
    throw new AppError(400, 'جلسة التحقق غير صالحة أو منتهية. أعد تسجيل الدخول.', 'OTP_INVALID');
  }

  const lastSentAt = new Date(String(row.lastSentAt)).getTime();
  const elapsedSeconds = Math.floor((Date.now() - lastSentAt) / 1000);
  if (elapsedSeconds < OTP_RESEND_COOLDOWN_SECONDS) {
    const waitSeconds = OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
    throw new AppError(
      429,
      `يرجى الانتظار ${waitSeconds} ثانية قبل إعادة إرسال الكود.`,
      'OTP_COOLDOWN'
    );
  }

  const code = generate6DigitOtp();
  const codeHash = await hashOtpCode(challengeId, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);
  const storeName = await getStoreDisplayName();
  const roleLabel = row.userRole === 'ADMIN' ? 'لوحة الإدارة' : 'حسابك';

  const text =
    `🔐 <b>كود تحقق جديد لتسجيل الدخول — ${escapeTelegramHtml(storeName)}</b>\n\n` +
    `مرحباً ${escapeTelegramHtml(String(row.userName ?? ''))}،\n` +
    `رمز الدخول الجديد إلى ${roleLabel} هو:\n\n` +
    `<code>${code}</code>\n\n` +
    `⏱ صالح لمدة <b>5 دقائق</b>. لا تشاركه مع أي شخص.`;

  const outcome = await sendTelegramMessage({
    chat_id: String(row.telegramChatId),
    text,
    parse_mode: 'HTML',
  });

  if (!outcome.ok) {
    throw new AppError(502, 'تعذّر إعادة إرسال الكود عبر تيليجرام، حاول لاحقاً.', 'TELEGRAM_OTP_SEND_FAILED');
  }

  await sql`
    UPDATE "LoginOtpChallenge"
    SET
      "codeHash" = ${codeHash},
      "attempts" = 0,
      "expiresAt" = ${expiresAt.toISOString()},
      "lastSentAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${challengeId}
  `;

  return {
    expiresInSeconds: OTP_TTL_SECONDS,
    resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  };
}
