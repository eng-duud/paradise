import { Hono } from 'hono';
import { z } from 'zod';
import {
  adminUpdateUserStatusSchema,
  bannerSchema,
  categorySchema,
  convertYerToSar,
  currencyPreviewQuerySchema,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  paymentAccountSchema,
  productSchema,
  reviewReceiptSchema,
  shippingZoneSchema,
  siteSettingsUpdateSchema,
  telegramBroadcastSchema,
  telegramDirectMessageSchema,
  telegramSettingsSchema,
  updateOrderStatusSchema,
  type OrderStatus,
  type SarRoundingMode,
} from '../../_shared/index.ts';
import { getSql, newId, toIso } from '../config/db.ts';
import { requireAdminUser } from '../lib/auth.ts';
import {
  deleteStoredAsset,
  getActiveStorageDriver,
  uploadPublicImage,
} from '../lib/cloudinary.ts';
import { AppError } from '../lib/errors.ts';
import { assertValidImageFile, MAX_IMAGE_BYTES } from '../lib/file-validation.ts';
import {
  hydrateOrders,
  hydrateProducts,
  mapBanner,
  mapCategory,
  mapPaymentAccount,
  mapShippingZone,
  mapSiteSettings,
  type Row,
} from '../lib/mappers.ts';
import {
  CONFIRMED_ORDER_STATUSES,
  getAdminCustomers,
  getAdminDashboardAnalytics,
  normalizeDashboardDays,
} from '../services/analytics.service.ts';
import { reviewOrderReceipt, updateOrderStatus } from '../services/order.service.ts';
import { computeSetupChecklist, getOrCreateSiteSettings } from '../services/site.service.ts';
import {
  getTelegramOverview,
  notifyCustomerOrderStatusChanged,
  sendAdminTestTelegramMessage,
  sendDirectTelegramMessage,
  sendTelegramBroadcast,
  updateTelegramSettings,
} from '../services/telegram.service.ts';
import { DEMO_CATEGORIES, DEMO_PRODUCTS } from '../data/demo-catalog.ts';

export const adminRoutes = new Hono();

// Protect every /admin/* endpoint
adminRoutes.use('*', async (c, next) => {
  const admin = await requireAdminUser(c);
  c.set('adminUser' as never, admin as never);
  await next();
});

function getAdminId(c: { get: (k: never) => unknown }): string {
  const user = c.get('adminUser' as never) as { id: string };
  return user.id;
}

const toggleActiveSchema = z.object({ isActive: z.boolean() });
const toggleProductFieldSchema = z.object({
  field: z.enum(['isActive', 'isFeatured']),
  value: z.boolean(),
});
const updateProductStockSchema = z.object({
  variantId: z.string().min(1).nullable().optional(),
  stock: z.number().int().min(0).max(1_000_000),
});

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function formText(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === 'string' ? v : '';
}

function formBool(form: FormData, key: string): boolean {
  const v = form.get(key);
  return v === 'true' || v === '1' || v === 'on';
}

function formToPlainObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

// ==================== Dashboard Overview ====================
adminRoutes.get('/dashboard', async (c) => {
  const sql = getSql();
  const days = normalizeDashboardDays(c.req.query('days'));
  const settings = await getOrCreateSiteSettings();
  const exchangeRate = Number(settings.exchangeRateYerPerSar);
  const roundingMode = settings.sarRoundingMode as SarRoundingMode;

  const [
    pendingRows,
    retryRows,
    totalRows,
    revenueRows,
    activeProductRows,
    setupChecklist,
    recentOrderRows,
  ] = await Promise.all([
    sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Order" WHERE "status" = 'PENDING_PAYMENT_REVIEW'`,
    sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Order" WHERE "status" = 'RECEIPT_REJECTED_RETRY'`,
    sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Order"`,
    sql<Array<{ count: string; sumYer: string | null; sumSar: string | null }>>`
      SELECT COUNT(*)::text AS count, SUM("totalYer")::text AS "sumYer", SUM("totalSarSnapshot")::text AS "sumSar"
      FROM "Order"
      WHERE "status"::text IN ${sql([...CONFIRMED_ORDER_STATUSES])}
    `,
    sql<Row[]>`SELECT * FROM "Product" WHERE "isActive" = true`,
    computeSetupChecklist(settings),
    sql<Row[]>`SELECT * FROM "Order" ORDER BY "createdAt" DESC LIMIT 6`,
  ]);

  const confirmedOrdersCount = Number(revenueRows[0]?.count ?? 0);
  const revenueYer = Number(revenueRows[0]?.sumYer ?? 0);
  const revenueSar = Number(revenueRows[0]?.sumSar ?? 0);

  const [analytics, hydratedProducts, recentOrders] = await Promise.all([
    getAdminDashboardAnalytics(days, { count: confirmedOrdersCount, revenueYer, revenueSar }),
    hydrateProducts(activeProductRows, exchangeRate, roundingMode),
    hydrateOrders(recentOrderRows, { includeSignedReceipts: false }),
  ]);

  const allLowStockProducts = hydratedProducts
    .filter((p) => p.totalAvailableStock <= p.lowStockThreshold)
    .sort((a, b) => a.totalAvailableStock - b.totalAvailableStock);

  return c.json({
    windowDays: analytics.windowDays,
    stats: {
      pendingReviewCount: Number(pendingRows[0]?.count ?? 0),
      retryCount: Number(retryRows[0]?.count ?? 0),
      totalOrdersCount: Number(totalRows[0]?.count ?? 0),
      confirmedOrdersCount,
      revenueYer,
      revenueSar,
      lowStockCount: allLowStockProducts.length,
      activeProductsCount: activeProductRows.length,
      ...analytics.stats,
    },
    salesSeries: analytics.salesSeries,
    ordersByStatus: analytics.ordersByStatus,
    revenueByCategory: analytics.revenueByCategory,
    topProducts: analytics.topProducts,
    storageDriver: getActiveStorageDriver(),
    setupChecklist,
    setupProgress: {
      completed: setupChecklist.filter((ch) => ch.done).length,
      total: setupChecklist.length,
    },
    lowStockProducts: allLowStockProducts.slice(0, 8),
    recentOrders,
  });
});

// ==================== Customers Directory & Account Approval ====================
adminRoutes.get('/customers', async (c) => {
  const search = c.req.query('search') ?? '';
  const customers = await getAdminCustomers(search);
  return c.json({ customers });
});

adminRoutes.patch('/customers/:id/status', async (c) => {
  const sql = getSql();
  const input = adminUpdateUserStatusSchema.parse(await c.req.json().catch(() => ({})));
  const id = c.req.param('id');

  const rows = await sql<Row[]>`SELECT * FROM "User" WHERE "id" = ${id} LIMIT 1`;
  const target = rows[0];
  if (!target) throw new AppError(404, 'حساب العميل غير موجود', 'NOT_FOUND');
  if (target.role === 'ADMIN') {
    throw new AppError(400, 'لا يمكن تعديل حالة حساب المدير من هنا', 'CANNOT_MODIFY_ADMIN');
  }

  let updated: Row;
  if (input.status === 'ACTIVE') {
    const method = input.verificationMethod ?? 'ADMIN';
    const res = await sql<Row[]>`
      UPDATE "User"
      SET
        "status" = 'ACTIVE',
        "verificationMethod" = ${method},
        "verifiedAt" = NOW() AT TIME ZONE 'UTC',
        "pairingCipherHash" = NULL,
        "pairingCipherExpiresAt" = NULL,
        "activationCodeHash" = NULL,
        "activationCodeExpiresAt" = NULL,
        "activationAttempts" = 0,
        "pendingTelegramUserId" = NULL,
        "pendingTelegramChatId" = NULL,
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${id}
      RETURNING "id", "name", "phone", "status", "verificationMethod", "verifiedAt",
                "telegramUserId", "telegramUsername", "whatsappVerificationCode", "createdAt"
    `;
    updated = res[0];
  } else if (input.status === 'SUSPENDED') {
    const res = await sql<Row[]>`
      UPDATE "User"
      SET
        "status" = 'SUSPENDED',
        "pairingCipherHash" = NULL,
        "pairingCipherExpiresAt" = NULL,
        "activationCodeHash" = NULL,
        "activationCodeExpiresAt" = NULL,
        "pendingTelegramUserId" = NULL,
        "pendingTelegramChatId" = NULL,
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${id}
      RETURNING "id", "name", "phone", "status", "verificationMethod", "verifiedAt",
                "telegramUserId", "telegramUsername", "whatsappVerificationCode", "createdAt"
    `;
    updated = res[0];
  } else {
    const res = await sql<Row[]>`
      UPDATE "User"
      SET
        "status" = 'PENDING_APPROVAL',
        "verificationMethod" = 'NONE',
        "verifiedAt" = NULL,
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${id}
      RETURNING "id", "name", "phone", "status", "verificationMethod", "verifiedAt",
                "telegramUserId", "telegramUsername", "whatsappVerificationCode", "createdAt"
    `;
    updated = res[0];
  }

  return c.json({
    customer: {
      id: String(updated.id),
      name: String(updated.name),
      phone: String(updated.phone),
      status: updated.status,
      verificationMethod: updated.verificationMethod,
      verifiedAt: updated.verifiedAt ? toIso(updated.verifiedAt as string | Date) : null,
      telegramUserId: (updated.telegramUserId as string | null) ?? null,
      telegramUsername: (updated.telegramUsername as string | null) ?? null,
      whatsappVerificationCode: (updated.whatsappVerificationCode as string | null) ?? null,
      telegramLinked: Boolean(updated.telegramUserId),
      createdAt: toIso(updated.createdAt as string | Date),
    },
  });
});

// ==================== Site Settings ====================
adminRoutes.get('/settings', async (c) => {
  const settings = await getOrCreateSiteSettings();
  const checklist = await computeSetupChecklist(settings);
  return c.json({
    settings: mapSiteSettings(settings),
    checklist,
    storageDriver: getActiveStorageDriver(),
  });
});

adminRoutes.put('/settings', async (c) => {
  const sql = getSql();
  const input = siteSettingsUpdateSchema.parse(await c.req.json().catch(() => ({})));
  await getOrCreateSiteSettings();

  const updatedRows = await sql<Row[]>`
    UPDATE "SiteSettings"
    SET
      "storeNameAr" = ${input.storeNameAr},
      "storeNameEn" = ${input.storeNameEn},
      "taglineAr" = ${input.taglineAr},
      "descriptionAr" = ${input.descriptionAr},
      "announcementEnabled" = ${input.announcementEnabled},
      "announcementText" = ${input.announcementText},
      "announcementLink" = ${input.announcementLink || null},
      "contactPhone" = ${input.contactPhone},
      "contactWhatsappDisplay" = ${input.contactWhatsappDisplay},
      "contactEmail" = ${input.contactEmail},
      "addressAr" = ${input.addressAr},
      "workingHoursAr" = ${input.workingHoursAr},
      "socialLinks" = ${sql.json(input.socialLinks as Record<string, string | null | undefined>)},
      "footerAboutAr" = ${input.footerAboutAr},
      "copyrightText" = ${input.copyrightText},
      "shippingPolicyAr" = ${input.shippingPolicyAr},
      "returnPolicyAr" = ${input.returnPolicyAr},
      "exchangeRateYerPerSar" = ${input.exchangeRateYerPerSar},
      "sarRoundingMode" = ${input.sarRoundingMode},
      "showSarEquivalent" = ${input.showSarEquivalent},
      "primaryCurrencyLabel" = ${input.primaryCurrencyLabel},
      "secondaryCurrencyLabel" = ${input.secondaryCurrencyLabel},
      "freeShippingThresholdYer" = ${input.freeShippingThresholdYer ?? null},
      "seoTitle" = ${input.seoTitle},
      "seoDescription" = ${input.seoDescription},
      "heroBadgeAr" = ${input.heroBadgeAr},
      "heroTitleAr" = ${input.heroTitleAr},
      "heroSubtitleAr" = ${input.heroSubtitleAr},
      "heroCtaTextAr" = ${input.heroCtaTextAr},
      "heroCtaLink" = ${input.heroCtaLink || null},
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = 1
    RETURNING *
  `;
  const updated = updatedRows[0];
  const checklist = await computeSetupChecklist(updated);
  return c.json({ settings: mapSiteSettings(updated), checklist });
});

adminRoutes.post('/settings/upload/:assetType', async (c) => {
  const sql = getSql();
  const assetType = c.req.param('assetType');
  if (assetType !== 'logo' && assetType !== 'favicon' && assetType !== 'og') {
    throw new AppError(400, 'نوع الصورة غير مدعوم', 'INVALID_ASSET_TYPE');
  }

  const form = await c.req.formData();
  const file = form.get('image');
  const validated = await assertValidImageFile(
    file instanceof File ? file : null,
    MAX_IMAGE_BYTES,
    'صورة الهوية'
  );
  const settings = await getOrCreateSiteSettings();
  const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'branding');

  let oldPublicId: string | null = null;
  let updated: Row;
  if (assetType === 'logo') {
    oldPublicId = (settings.logoPublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "logoUrl" = ${uploaded.url}, "logoPublicId" = ${uploaded.publicId}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  } else if (assetType === 'favicon') {
    oldPublicId = (settings.faviconPublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "faviconUrl" = ${uploaded.url}, "faviconPublicId" = ${uploaded.publicId}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  } else {
    oldPublicId = (settings.ogImagePublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "ogImageUrl" = ${uploaded.url}, "ogImagePublicId" = ${uploaded.publicId}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  }

  if (oldPublicId) await deleteStoredAsset(oldPublicId, 'upload');
  return c.json({ settings: mapSiteSettings(updated) });
});

adminRoutes.delete('/settings/upload/:assetType', async (c) => {
  const sql = getSql();
  const assetType = c.req.param('assetType');
  if (assetType !== 'logo' && assetType !== 'favicon' && assetType !== 'og') {
    throw new AppError(400, 'نوع الصورة غير مدعوم', 'INVALID_ASSET_TYPE');
  }

  const settings = await getOrCreateSiteSettings();
  let oldPublicId: string | null = null;
  let updated: Row;
  if (assetType === 'logo') {
    oldPublicId = (settings.logoPublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "logoUrl" = NULL, "logoPublicId" = NULL, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  } else if (assetType === 'favicon') {
    oldPublicId = (settings.faviconPublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "faviconUrl" = NULL, "faviconPublicId" = NULL, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  } else {
    oldPublicId = (settings.ogImagePublicId as string | null) ?? null;
    const rows = await sql<Row[]>`
      UPDATE "SiteSettings" SET "ogImageUrl" = NULL, "ogImagePublicId" = NULL, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = 1 RETURNING *
    `;
    updated = rows[0];
  }

  if (oldPublicId) await deleteStoredAsset(oldPublicId, 'upload');
  return c.json({ settings: mapSiteSettings(updated) });
});

// ==================== Shipping Zones ====================
adminRoutes.get('/shipping-zones', async (c) => {
  const sql = getSql();
  const settings = await getOrCreateSiteSettings();
  const rate = Number(settings.exchangeRateYerPerSar);
  const mode = settings.sarRoundingMode as SarRoundingMode;
  const zones = await sql<Row[]>`SELECT * FROM "ShippingZone" ORDER BY "sortOrder" ASC, "nameAr" ASC`;
  return c.json({ shippingZones: zones.map((z) => mapShippingZone(z, rate, mode)) });
});

adminRoutes.post('/shipping-zones', async (c) => {
  const sql = getSql();
  const input = shippingZoneSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();
  const rows = await sql<Row[]>`
    INSERT INTO "ShippingZone" ("id", "nameAr", "feeYer", "estimatedDaysAr", "isActive", "sortOrder", "createdAt", "updatedAt")
    VALUES (${newId()}, ${input.nameAr}, ${input.feeYer}, ${input.estimatedDaysAr}, ${input.isActive}, ${input.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
    RETURNING *
  `;
  return c.json(
    {
      shippingZone: mapShippingZone(
        rows[0],
        Number(settings.exchangeRateYerPerSar),
        settings.sarRoundingMode as SarRoundingMode
      ),
    },
    201
  );
});

adminRoutes.put('/shipping-zones/:id', async (c) => {
  const sql = getSql();
  const input = shippingZoneSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();
  const rows = await sql<Row[]>`
    UPDATE "ShippingZone"
    SET "nameAr" = ${input.nameAr}, "feeYer" = ${input.feeYer}, "estimatedDaysAr" = ${input.estimatedDaysAr},
        "isActive" = ${input.isActive}, "sortOrder" = ${input.sortOrder}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${c.req.param('id')}
    RETURNING *
  `;
  if (rows.length === 0) throw new AppError(404, 'منطقة الشحن غير موجودة', 'NOT_FOUND');
  return c.json({
    shippingZone: mapShippingZone(
      rows[0],
      Number(settings.exchangeRateYerPerSar),
      settings.sarRoundingMode as SarRoundingMode
    ),
  });
});

adminRoutes.delete('/shipping-zones/:id', async (c) => {
  const sql = getSql();
  const rows = await sql<Array<{ id: string }>>`
    DELETE FROM "ShippingZone" WHERE "id" = ${c.req.param('id')} RETURNING "id"
  `;
  if (rows.length === 0) throw new AppError(404, 'منطقة الشحن غير موجودة', 'NOT_FOUND');
  return c.json({ ok: true });
});

// ==================== Payment Accounts ====================
adminRoutes.get('/payment-accounts', async (c) => {
  const sql = getSql();
  const accounts = await sql<Row[]>`SELECT * FROM "PaymentAccount" ORDER BY "sortOrder" ASC, "createdAt" ASC`;
  return c.json({ paymentAccounts: accounts.map(mapPaymentAccount) });
});

adminRoutes.post('/payment-accounts', async (c) => {
  const sql = getSql();
  const input = paymentAccountSchema.parse(await c.req.json().catch(() => ({})));
  const rows = await sql<Row[]>`
    INSERT INTO "PaymentAccount" ("id", "nameAr", "type", "accountHolder", "accountNumber", "currency", "instructionsAr", "isActive", "sortOrder", "createdAt", "updatedAt")
    VALUES (${newId()}, ${input.nameAr}, ${input.type}, ${input.accountHolder}, ${input.accountNumber}, ${input.currency}, ${input.instructionsAr}, ${input.isActive}, ${input.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
    RETURNING *
  `;
  return c.json({ paymentAccount: mapPaymentAccount(rows[0]) }, 201);
});

adminRoutes.put('/payment-accounts/:id', async (c) => {
  const sql = getSql();
  const input = paymentAccountSchema.parse(await c.req.json().catch(() => ({})));
  const rows = await sql<Row[]>`
    UPDATE "PaymentAccount"
    SET "nameAr" = ${input.nameAr}, "type" = ${input.type}, "accountHolder" = ${input.accountHolder},
        "accountNumber" = ${input.accountNumber}, "currency" = ${input.currency},
        "instructionsAr" = ${input.instructionsAr}, "isActive" = ${input.isActive},
        "sortOrder" = ${input.sortOrder}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${c.req.param('id')}
    RETURNING *
  `;
  if (rows.length === 0) throw new AppError(404, 'حساب الدفع غير موجود', 'NOT_FOUND');
  return c.json({ paymentAccount: mapPaymentAccount(rows[0]) });
});

adminRoutes.delete('/payment-accounts/:id', async (c) => {
  const sql = getSql();
  const rows = await sql<Row[]>`
    DELETE FROM "PaymentAccount" WHERE "id" = ${c.req.param('id')} RETURNING "logoPublicId"
  `;
  if (rows.length === 0) throw new AppError(404, 'حساب الدفع غير موجود', 'NOT_FOUND');
  const logoPublicId = rows[0].logoPublicId as string | null;
  if (logoPublicId) await deleteStoredAsset(logoPublicId, 'upload');
  return c.json({ ok: true });
});

// ==================== Banners ====================
adminRoutes.get('/banners', async (c) => {
  const sql = getSql();
  const banners = await sql<Row[]>`SELECT * FROM "Banner" ORDER BY "sortOrder" ASC, "createdAt" DESC`;
  return c.json({ banners: banners.map(mapBanner) });
});

adminRoutes.post('/banners', async (c) => {
  const sql = getSql();
  const form = await c.req.formData();
  const input = bannerSchema.parse({
    ...formToPlainObject(form),
    isActive: formBool(form, 'isActive'),
    sortOrder: formText(form, 'sortOrder') || 0,
  });
  const file = form.get('image');
  const validated = await assertValidImageFile(
    file instanceof File ? file : null,
    MAX_IMAGE_BYTES,
    'صورة البانر'
  );
  const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'banners');

  const rows = await sql<Row[]>`
    INSERT INTO "Banner" ("id", "titleAr", "subtitleAr", "badgeAr", "ctaTextAr", "ctaLink", "imageUrl", "imagePublicId", "isActive", "sortOrder", "createdAt", "updatedAt")
    VALUES (${newId()}, ${input.titleAr}, ${input.subtitleAr}, ${input.badgeAr}, ${input.ctaTextAr}, ${input.ctaLink || '/products'}, ${uploaded.url}, ${uploaded.publicId}, ${input.isActive}, ${input.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
    RETURNING *
  `;
  return c.json({ banner: mapBanner(rows[0]) }, 201);
});

adminRoutes.put('/banners/:id', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const existingRows = await sql<Row[]>`SELECT * FROM "Banner" WHERE "id" = ${id} LIMIT 1`;
  const existing = existingRows[0];
  if (!existing) throw new AppError(404, 'البانر غير موجود', 'NOT_FOUND');

  const form = await c.req.formData();
  const input = bannerSchema.parse({
    ...formToPlainObject(form),
    isActive: formBool(form, 'isActive'),
    sortOrder: formText(form, 'sortOrder') || existing.sortOrder,
  });

  let imageUrl = String(existing.imageUrl);
  let imagePublicId = (existing.imagePublicId as string | null) ?? null;
  const file = form.get('image');
  const hasNewFile = file instanceof File && file.size > 0;
  if (hasNewFile) {
    const validated = await assertValidImageFile(file, MAX_IMAGE_BYTES, 'صورة البانر');
    const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'banners');
    imageUrl = uploaded.url;
    imagePublicId = uploaded.publicId;
  }

  const rows = await sql<Row[]>`
    UPDATE "Banner"
    SET "titleAr" = ${input.titleAr}, "subtitleAr" = ${input.subtitleAr}, "badgeAr" = ${input.badgeAr},
        "ctaTextAr" = ${input.ctaTextAr}, "ctaLink" = ${input.ctaLink || '/products'},
        "imageUrl" = ${imageUrl}, "imagePublicId" = ${imagePublicId},
        "isActive" = ${input.isActive}, "sortOrder" = ${input.sortOrder},
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${id}
    RETURNING *
  `;

  if (hasNewFile && existing.imagePublicId) {
    await deleteStoredAsset(String(existing.imagePublicId), 'upload');
  }
  return c.json({ banner: mapBanner(rows[0]) });
});

adminRoutes.patch('/banners/:id/toggle', async (c) => {
  const sql = getSql();
  const input = toggleActiveSchema.parse(await c.req.json().catch(() => ({})));
  const rows = await sql<Row[]>`
    UPDATE "Banner" SET "isActive" = ${input.isActive}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${c.req.param('id')} RETURNING *
  `;
  if (rows.length === 0) throw new AppError(404, 'البانر غير موجود', 'NOT_FOUND');
  return c.json({ banner: mapBanner(rows[0]) });
});

adminRoutes.delete('/banners/:id', async (c) => {
  const sql = getSql();
  const rows = await sql<Row[]>`
    DELETE FROM "Banner" WHERE "id" = ${c.req.param('id')} RETURNING "imagePublicId"
  `;
  if (rows.length === 0) throw new AppError(404, 'البانر غير موجود', 'NOT_FOUND');
  if (rows[0].imagePublicId) await deleteStoredAsset(String(rows[0].imagePublicId), 'upload');
  return c.json({ ok: true });
});

// ==================== Categories ====================
adminRoutes.get('/categories', async (c) => {
  const sql = getSql();
  const categories = await sql<Array<Row & { productCount: string }>>`
    SELECT c.*, (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = c."id") AS "productCount"
    FROM "Category" c
    ORDER BY c."sortOrder" ASC, c."nameAr" ASC
  `;
  return c.json({
    categories: categories.map((cat) => mapCategory(cat, Number(cat.productCount ?? 0))),
  });
});

adminRoutes.post('/categories', async (c) => {
  const sql = getSql();
  const form = await c.req.formData();
  const input = categorySchema.parse({
    ...formToPlainObject(form),
    isActive: formBool(form, 'isActive'),
    sortOrder: formText(form, 'sortOrder') || 0,
  });

  let imageUrl: string | null = null;
  let imagePublicId: string | null = null;
  const file = form.get('image');
  if (file instanceof File && file.size > 0) {
    const validated = await assertValidImageFile(file, MAX_IMAGE_BYTES, 'صورة القسم');
    const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'categories');
    imageUrl = uploaded.url;
    imagePublicId = uploaded.publicId;
  }

  const rows = await sql<Row[]>`
    INSERT INTO "Category" ("id", "nameAr", "slug", "descriptionAr", "imageUrl", "imagePublicId", "isActive", "sortOrder", "createdAt", "updatedAt")
    VALUES (${newId()}, ${input.nameAr}, ${input.slug}, ${input.descriptionAr}, ${imageUrl}, ${imagePublicId}, ${input.isActive}, ${input.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
    RETURNING *
  `;
  return c.json({ category: mapCategory(rows[0], 0) }, 201);
});

adminRoutes.put('/categories/:id', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const existingRows = await sql<Row[]>`SELECT * FROM "Category" WHERE "id" = ${id} LIMIT 1`;
  const existing = existingRows[0];
  if (!existing) throw new AppError(404, 'القسم غير موجود', 'NOT_FOUND');

  const form = await c.req.formData();
  const input = categorySchema.parse({
    ...formToPlainObject(form),
    isActive: formBool(form, 'isActive'),
    sortOrder: formText(form, 'sortOrder') || existing.sortOrder,
  });

  let imageUrl = (existing.imageUrl as string | null) ?? null;
  let imagePublicId = (existing.imagePublicId as string | null) ?? null;
  const file = form.get('image');
  const hasNewFile = file instanceof File && file.size > 0;
  if (hasNewFile) {
    const validated = await assertValidImageFile(file, MAX_IMAGE_BYTES, 'صورة القسم');
    const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'categories');
    imageUrl = uploaded.url;
    imagePublicId = uploaded.publicId;
  }

  const rows = await sql<Array<Row & { productCount: string }>>`
    UPDATE "Category"
    SET "nameAr" = ${input.nameAr}, "slug" = ${input.slug}, "descriptionAr" = ${input.descriptionAr},
        "imageUrl" = ${imageUrl}, "imagePublicId" = ${imagePublicId},
        "isActive" = ${input.isActive}, "sortOrder" = ${input.sortOrder},
        "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${id}
    RETURNING *, (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = "Category"."id") AS "productCount"
  `;
  if (hasNewFile && existing.imagePublicId) {
    await deleteStoredAsset(String(existing.imagePublicId), 'upload');
  }
  return c.json({ category: mapCategory(rows[0], Number(rows[0].productCount ?? 0)) });
});

adminRoutes.patch('/categories/:id/toggle', async (c) => {
  const sql = getSql();
  const input = toggleActiveSchema.parse(await c.req.json().catch(() => ({})));
  const rows = await sql<Array<Row & { productCount: string }>>`
    UPDATE "Category" SET "isActive" = ${input.isActive}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${c.req.param('id')}
    RETURNING *, (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = "Category"."id") AS "productCount"
  `;
  if (rows.length === 0) throw new AppError(404, 'القسم غير موجود', 'NOT_FOUND');
  return c.json({ category: mapCategory(rows[0], Number(rows[0].productCount ?? 0)) });
});

adminRoutes.delete('/categories/:id', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const cnt = await sql<Array<{ count: string }>>`
    SELECT COUNT(*)::text AS count FROM "Product" WHERE "categoryId" = ${id}
  `;
  if (Number(cnt[0]?.count ?? 0) > 0) {
    throw new AppError(400, 'لا يمكن حذف قسم يحتوي على منتجات. انقل المنتجات أو احذفها أولاً.', 'CATEGORY_NOT_EMPTY');
  }
  const rows = await sql<Row[]>`
    DELETE FROM "Category" WHERE "id" = ${id} RETURNING "imagePublicId"
  `;
  if (rows.length === 0) throw new AppError(404, 'القسم غير موجود', 'NOT_FOUND');
  if (rows[0].imagePublicId) await deleteStoredAsset(String(rows[0].imagePublicId), 'upload');
  return c.json({ ok: true });
});

// ==================== Products ====================
adminRoutes.get('/products', async (c) => {
  const sql = getSql();
  const settings = await getOrCreateSiteSettings();
  const search = (c.req.query('search') ?? '').trim();
  const pattern = `%${search}%`;

  const rows = search
    ? await sql<Row[]>`
        SELECT * FROM "Product"
        WHERE "nameAr" ILIKE ${pattern} OR COALESCE("sku", '') ILIKE ${pattern} OR "slug" ILIKE ${pattern}
        ORDER BY "createdAt" DESC
      `
    : await sql<Row[]>`SELECT * FROM "Product" ORDER BY "createdAt" DESC`;

  const products = await hydrateProducts(
    rows,
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ products });
});

adminRoutes.get('/products/:id', async (c) => {
  const sql = getSql();
  const settings = await getOrCreateSiteSettings();
  const rows = await sql<Row[]>`SELECT * FROM "Product" WHERE "id" = ${c.req.param('id')} LIMIT 1`;
  if (rows.length === 0) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');
  const [product] = await hydrateProducts(
    rows,
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product });
});

adminRoutes.post('/products', async (c) => {
  const sql = getSql();
  const input = productSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();
  if (input.hasVariants && input.variants.length === 0) {
    throw new AppError(400, 'يرجى إضافة خيار واحد على الأقل عند تفعيل المتغيرات', 'VARIANTS_REQUIRED');
  }

  const productId = newId();
  const createdRow = await sql.begin(async (tx) => {
    const inserted = await tx<Row[]>`
      INSERT INTO "Product" (
        "id", "categoryId", "nameAr", "slug", "sku", "shortDescriptionAr", "descriptionAr",
        "priceYer", "compareAtPriceYer", "stock", "lowStockThreshold", "hasVariants",
        "isFeatured", "isActive", "createdAt", "updatedAt"
      ) VALUES (
        ${productId}, ${input.categoryId}, ${input.nameAr}, ${input.slug}, ${input.sku || null},
        ${input.shortDescriptionAr}, ${input.descriptionAr}, ${input.priceYer},
        ${input.compareAtPriceYer ?? null}, ${input.hasVariants ? 0 : input.stock},
        ${input.lowStockThreshold}, ${input.hasVariants}, ${input.isFeatured}, ${input.isActive},
        NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
      )
      RETURNING *
    `;

    if (input.hasVariants) {
      for (let idx = 0; idx < input.variants.length; idx += 1) {
        const v = input.variants[idx];
        await tx`
          INSERT INTO "ProductVariant" (
            "id", "productId", "labelAr", "attributes", "sku", "priceYer",
            "stock", "isActive", "sortOrder", "createdAt", "updatedAt"
          ) VALUES (
            ${newId()}, ${productId}, ${v.labelAr}, ${tx.json(v.attributes)},
            ${v.sku || null}, ${v.priceYer ?? null}, ${v.stock}, ${v.isActive},
            ${v.sortOrder ?? idx}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
          )
        `;
      }
    }
    return inserted[0];
  });

  const [product] = await hydrateProducts(
    [createdRow],
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product }, 201);
});

adminRoutes.put('/products/:id', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const input = productSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();

  const existingRows = await sql<Row[]>`SELECT * FROM "Product" WHERE "id" = ${id} LIMIT 1`;
  if (existingRows.length === 0) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');
  const existingVariants = await sql<Array<{ id: string }>>`
    SELECT "id" FROM "ProductVariant" WHERE "productId" = ${id}
  `;

  if (input.hasVariants && input.variants.length === 0) {
    throw new AppError(400, 'يرجى إضافة خيار واحد على الأقل عند تفعيل المتغيرات', 'VARIANTS_REQUIRED');
  }

  const updatedRow = await sql.begin(async (tx) => {
    const prodRes = await tx<Row[]>`
      UPDATE "Product"
      SET "categoryId" = ${input.categoryId}, "nameAr" = ${input.nameAr}, "slug" = ${input.slug},
          "sku" = ${input.sku || null}, "shortDescriptionAr" = ${input.shortDescriptionAr},
          "descriptionAr" = ${input.descriptionAr}, "priceYer" = ${input.priceYer},
          "compareAtPriceYer" = ${input.compareAtPriceYer ?? null},
          "stock" = ${input.hasVariants ? 0 : input.stock},
          "lowStockThreshold" = ${input.lowStockThreshold}, "hasVariants" = ${input.hasVariants},
          "isFeatured" = ${input.isFeatured}, "isActive" = ${input.isActive},
          "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${id}
      RETURNING *
    `;

    if (input.hasVariants) {
      const existingIds = new Set(existingVariants.map((v) => v.id));
      const incomingIds = new Set(input.variants.map((v) => v.id).filter(Boolean) as string[]);
      const toDelete = existingVariants.filter((v) => !incomingIds.has(v.id)).map((v) => v.id);
      if (toDelete.length > 0) {
        await tx`DELETE FROM "ProductVariant" WHERE "id" IN ${tx(toDelete)}`;
      }

      for (let idx = 0; idx < input.variants.length; idx += 1) {
        const v = input.variants[idx];
        if (v.id && existingIds.has(v.id)) {
          await tx`
            UPDATE "ProductVariant"
            SET "labelAr" = ${v.labelAr}, "attributes" = ${tx.json(v.attributes)},
                "sku" = ${v.sku || null}, "priceYer" = ${v.priceYer ?? null},
                "stock" = ${v.stock}, "isActive" = ${v.isActive},
                "sortOrder" = ${v.sortOrder ?? idx}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
            WHERE "id" = ${v.id}
          `;
        } else {
          await tx`
            INSERT INTO "ProductVariant" (
              "id", "productId", "labelAr", "attributes", "sku", "priceYer",
              "stock", "isActive", "sortOrder", "createdAt", "updatedAt"
            ) VALUES (
              ${newId()}, ${id}, ${v.labelAr}, ${tx.json(v.attributes)},
              ${v.sku || null}, ${v.priceYer ?? null}, ${v.stock}, ${v.isActive},
              ${v.sortOrder ?? idx}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
            )
          `;
        }
      }
    } else {
      await tx`DELETE FROM "ProductVariant" WHERE "productId" = ${id}`;
    }

    return prodRes[0];
  });

  const [product] = await hydrateProducts(
    [updatedRow],
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product });
});

const MAX_IMAGES_PER_PRODUCT = 8;

adminRoutes.post('/products/:id/images', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const prodRows = await sql<Row[]>`SELECT "id", "nameAr" FROM "Product" WHERE "id" = ${id} LIMIT 1`;
  if (prodRows.length === 0) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');
  const product = prodRows[0];

  const existingImgs = await sql<Array<{ isPrimary: boolean; sortOrder: number }>>`
    SELECT "isPrimary", "sortOrder" FROM "ProductImage" WHERE "productId" = ${id}
  `;

  const form = await c.req.formData();
  const files = form.getAll('images').filter((v): v is File => v instanceof File && v.size > 0);
  if (files.length === 0) {
    throw new AppError(400, 'يرجى اختيار صورة واحدة على الأقل', 'FILES_REQUIRED');
  }

  const remainingSlots = MAX_IMAGES_PER_PRODUCT - existingImgs.length;
  if (remainingSlots <= 0) {
    throw new AppError(
      400,
      `وصل هذا المنتج للحد الأقصى (${MAX_IMAGES_PER_PRODUCT} صور). احذف صورة قديمة قبل إضافة صور جديدة.`,
      'MAX_IMAGES_REACHED'
    );
  }
  if (files.length > remainingSlots) {
    throw new AppError(
      400,
      `يمكنك إضافة ${remainingSlots} صور فقط لهذا المنتج (الحد الأقصى الإجمالي ${MAX_IMAGES_PER_PRODUCT} صور).`,
      'MAX_IMAGES_EXCEEDED'
    );
  }

  const validatedFiles = await Promise.all(
    files.map((file) => assertValidImageFile(file, MAX_IMAGE_BYTES, 'صورة المنتج'))
  );

  const hasPrimaryAlready = existingImgs.some((i) => i.isPrimary);
  const maxSortOrder =
    existingImgs.length > 0 ? Math.max(...existingImgs.map((i) => Number(i.sortOrder))) : -1;

  const uploadedAssets: Array<{ url: string; publicId: string }> = [];
  try {
    for (const validated of validatedFiles) {
      const uploaded = await uploadPublicImage(validated.bytes, validated.format, 'products');
      uploadedAssets.push({ url: uploaded.url, publicId: uploaded.publicId });
    }

    const createdImages = await sql.begin(async (tx) => {
      const inserted: Row[] = [];
      for (let idx = 0; idx < uploadedAssets.length; idx += 1) {
        const asset = uploadedAssets[idx];
        const rows = await tx<Row[]>`
          INSERT INTO "ProductImage" ("id", "productId", "url", "publicId", "altAr", "isPrimary", "sortOrder", "createdAt")
          VALUES (${newId()}, ${id}, ${asset.url}, ${asset.publicId}, ${String(product.nameAr)}, ${!hasPrimaryAlready && idx === 0}, ${maxSortOrder + 1 + idx}, NOW() AT TIME ZONE 'UTC')
          RETURNING *
        `;
        inserted.push(rows[0]);
      }
      return inserted;
    });

    return c.json({ images: createdImages }, 201);
  } catch (err) {
    for (const asset of uploadedAssets) {
      await deleteStoredAsset(asset.publicId, 'upload');
    }
    throw err;
  }
});

adminRoutes.patch('/products/:id/images/:imageId/primary', async (c) => {
  const sql = getSql();
  const productId = c.req.param('id');
  const imageId = c.req.param('imageId');

  const img = await sql<Array<{ id: string }>>`
    SELECT "id" FROM "ProductImage" WHERE "id" = ${imageId} AND "productId" = ${productId} LIMIT 1
  `;
  if (img.length === 0) throw new AppError(404, 'الصورة غير موجودة ضمن هذا المنتج', 'NOT_FOUND');

  await sql.begin(async (tx) => {
    await tx`UPDATE "ProductImage" SET "isPrimary" = false WHERE "productId" = ${productId}`;
    await tx`UPDATE "ProductImage" SET "isPrimary" = true WHERE "id" = ${imageId}`;
  });
  return c.json({ ok: true });
});

adminRoutes.delete('/products/:id/images/:imageId', async (c) => {
  const sql = getSql();
  const productId = c.req.param('id');
  const imageId = c.req.param('imageId');

  const deletedRows = await sql<Row[]>`
    DELETE FROM "ProductImage"
    WHERE "id" = ${imageId} AND "productId" = ${productId}
    RETURNING "publicId", "isPrimary"
  `;
  if (deletedRows.length === 0) throw new AppError(404, 'الصورة غير موجودة', 'NOT_FOUND');

  const deleted = deletedRows[0];
  if (deleted.publicId) await deleteStoredAsset(String(deleted.publicId), 'upload');

  if (deleted.isPrimary) {
    const firstRemaining = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "ProductImage" WHERE "productId" = ${productId} ORDER BY "sortOrder" ASC LIMIT 1
    `;
    if (firstRemaining[0]) {
      await sql`UPDATE "ProductImage" SET "isPrimary" = true WHERE "id" = ${firstRemaining[0].id}`;
    }
  }
  return c.json({ ok: true });
});

adminRoutes.patch('/products/:id/toggle', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const input = toggleProductFieldSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();

  const rows =
    input.field === 'isActive'
      ? await sql<Row[]>`UPDATE "Product" SET "isActive" = ${input.value}, "updatedAt" = NOW() AT TIME ZONE 'UTC' WHERE "id" = ${id} RETURNING *`
      : await sql<Row[]>`UPDATE "Product" SET "isFeatured" = ${input.value}, "updatedAt" = NOW() AT TIME ZONE 'UTC' WHERE "id" = ${id} RETURNING *`;

  if (rows.length === 0) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');
  const [product] = await hydrateProducts(
    rows,
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product });
});

adminRoutes.patch('/products/:id/stock', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const input = updateProductStockSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await getOrCreateSiteSettings();

  const prodRows = await sql<Row[]>`SELECT * FROM "Product" WHERE "id" = ${id} LIMIT 1`;
  const existing = prodRows[0];
  if (!existing) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');

  if (input.variantId) {
    const vRes = await sql<Array<{ id: string }>>`
      UPDATE "ProductVariant"
      SET "stock" = ${input.stock}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${input.variantId} AND "productId" = ${id}
      RETURNING "id"
    `;
    if (vRes.length === 0) throw new AppError(404, 'المتغير غير موجود', 'VARIANT_NOT_FOUND');
  } else {
    if (existing.hasVariants) {
      throw new AppError(
        400,
        'هذا المنتج يحتوي على متغيرات؛ يرجى تحديد المتغير لتحديث مخزونه',
        'VARIANT_REQUIRED'
      );
    }
    await sql`
      UPDATE "Product" SET "stock" = ${input.stock}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${id}
    `;
  }

  const updatedRows = await sql<Row[]>`SELECT * FROM "Product" WHERE "id" = ${id} LIMIT 1`;
  const [product] = await hydrateProducts(
    updatedRows,
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product });
});

adminRoutes.post('/products/:id/duplicate', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const settings = await getOrCreateSiteSettings();

  const sourceRows = await sql<Row[]>`SELECT * FROM "Product" WHERE "id" = ${id} LIMIT 1`;
  const source = sourceRows[0];
  if (!source) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');

  const [sourceImages, sourceVariants] = await Promise.all([
    sql<Row[]>`SELECT * FROM "ProductImage" WHERE "productId" = ${id} ORDER BY "sortOrder" ASC`,
    sql<Row[]>`SELECT * FROM "ProductVariant" WHERE "productId" = ${id} ORDER BY "sortOrder" ASC`,
  ]);

  const randHex = () => {
    const b = new Uint8Array(2);
    crypto.getRandomValues(b);
    return Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
  };

  let suffix = randHex();
  let slug = `${String(source.slug)}-copy-${suffix}`;
  while ((await sql<Array<{ id: string }>>`SELECT "id" FROM "Product" WHERE "slug" = ${slug} LIMIT 1`).length > 0) {
    suffix = randHex();
    slug = `${String(source.slug)}-copy-${suffix}`;
  }
  const upperSuffix = suffix.toUpperCase();
  const newProductId = newId();

  const clonedRow = await sql.begin(async (tx) => {
    const inserted = await tx<Row[]>`
      INSERT INTO "Product" (
        "id", "categoryId", "nameAr", "slug", "sku", "shortDescriptionAr", "descriptionAr",
        "priceYer", "compareAtPriceYer", "stock", "lowStockThreshold", "hasVariants",
        "isFeatured", "isActive", "createdAt", "updatedAt"
      ) VALUES (
        ${newProductId}, ${String(source.categoryId)}, ${`${String(source.nameAr)} (نسخة)`},
        ${slug}, ${source.sku ? `${String(source.sku)}-COPY-${upperSuffix}` : null},
        ${String(source.shortDescriptionAr)}, ${String(source.descriptionAr)},
        ${Number(source.priceYer)}, ${source.compareAtPriceYer === null ? null : Number(source.compareAtPriceYer)},
        ${source.hasVariants ? 0 : Number(source.stock)}, ${Number(source.lowStockThreshold)},
        ${Boolean(source.hasVariants)}, false, false,
        NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
      )
      RETURNING *
    `;

    for (const img of sourceImages) {
      await tx`
        INSERT INTO "ProductImage" ("id", "productId", "url", "publicId", "altAr", "isPrimary", "sortOrder", "createdAt")
        VALUES (${newId()}, ${newProductId}, ${String(img.url)}, NULL, ${String(img.altAr)}, ${Boolean(img.isPrimary)}, ${Number(img.sortOrder)}, NOW() AT TIME ZONE 'UTC')
      `;
    }

    if (source.hasVariants) {
      for (const v of sourceVariants) {
        const attrs =
          v.attributes && typeof v.attributes === 'object' && !Array.isArray(v.attributes)
            ? (v.attributes as Record<string, string>)
            : {};
        await tx`
          INSERT INTO "ProductVariant" (
            "id", "productId", "labelAr", "attributes", "sku", "priceYer",
            "stock", "isActive", "sortOrder", "createdAt", "updatedAt"
          ) VALUES (
            ${newId()}, ${newProductId}, ${String(v.labelAr)}, ${tx.json(attrs)},
            ${v.sku ? `${String(v.sku)}-COPY-${upperSuffix}` : null},
            ${v.priceYer === null ? null : Number(v.priceYer)},
            ${Number(v.stock)}, ${Boolean(v.isActive)}, ${Number(v.sortOrder)},
            NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
          )
        `;
      }
    }

    return inserted[0];
  });

  const [product] = await hydrateProducts(
    [clonedRow],
    Number(settings.exchangeRateYerPerSar),
    settings.sarRoundingMode as SarRoundingMode
  );
  return c.json({ product }, 201);
});

adminRoutes.delete('/products/:id', async (c) => {
  const sql = getSql();
  const id = c.req.param('id');
  const images = await sql<Array<{ publicId: string | null }>>`
    SELECT "publicId" FROM "ProductImage" WHERE "productId" = ${id}
  `;
  const deleted = await sql<Array<{ id: string }>>`
    DELETE FROM "Product" WHERE "id" = ${id} RETURNING "id"
  `;
  if (deleted.length === 0) throw new AppError(404, 'المنتج غير موجود', 'NOT_FOUND');
  for (const img of images) {
    if (img.publicId) await deleteStoredAsset(img.publicId, 'upload');
  }
  return c.json({ ok: true });
});

// ==================== Orders & Receipt Verification ====================
adminRoutes.get('/orders', async (c) => {
  const sql = getSql();
  const rawStatus = (c.req.query('status') ?? '').trim() || 'ALL';
  const search = (c.req.query('search') ?? '').trim();
  const hasStatus = rawStatus !== 'ALL';
  if (hasStatus && !(ORDER_STATUSES as readonly string[]).includes(rawStatus)) {
    throw new AppError(400, 'حالة الطلب غير صالحة', 'INVALID_ORDER_STATUS');
  }
  const pattern = `%${search}%`;

  const [orderRows, statusGroups] = await Promise.all([
    sql<Row[]>`
      SELECT * FROM "Order"
      WHERE true
        ${hasStatus ? sql`AND "status" = ${rawStatus}::"OrderStatus"` : sql``}
        ${search ? sql`AND ("orderNumber" ILIKE ${pattern} OR "customerName" ILIKE ${pattern} OR "customerPhone" ILIKE ${pattern})` : sql``}
      ORDER BY "createdAt" DESC
    `,
    sql<Array<{ status: OrderStatus; count: string }>>`
      SELECT "status", COUNT(*)::text AS count FROM "Order" GROUP BY "status"
    `,
  ]);

  const byStatus: Record<OrderStatus, number> = {
    PENDING_PAYMENT_REVIEW: 0,
    RECEIPT_REJECTED_RETRY: 0,
    CONFIRMED: 0,
    PREPARING: 0,
    SHIPPED: 0,
    DELIVERED: 0,
    CANCELLED: 0,
  };
  let total = 0;
  for (const g of statusGroups) {
    byStatus[g.status] = Number(g.count);
    total += Number(g.count);
  }

  const orders = await hydrateOrders(orderRows, { includeSignedReceipts: false });
  return c.json({ orders, statusCounts: { total, byStatus } });
});

adminRoutes.get('/orders/export', async (c) => {
  const sql = getSql();
  const rawStatus = (c.req.query('status') ?? '').trim() || 'ALL';
  const search = (c.req.query('search') ?? '').trim();
  const hasStatus = rawStatus !== 'ALL';
  if (hasStatus && !(ORDER_STATUSES as readonly string[]).includes(rawStatus)) {
    throw new AppError(400, 'حالة الطلب غير صالحة', 'INVALID_ORDER_STATUS');
  }
  const pattern = `%${search}%`;

  const orderRows = await sql<Row[]>`
    SELECT * FROM "Order"
    WHERE true
      ${hasStatus ? sql`AND "status" = ${rawStatus}::"OrderStatus"` : sql``}
      ${search ? sql`AND ("orderNumber" ILIKE ${pattern} OR "customerName" ILIKE ${pattern} OR "customerPhone" ILIKE ${pattern})` : sql``}
    ORDER BY "createdAt" DESC
  `;
  const orders = await hydrateOrders(orderRows, { includeSignedReceipts: false });

  const headers = [
    'رقم الطلب',
    'الحالة',
    'اسم العميل',
    'رقم الهاتف',
    'المدينة',
    'العنوان',
    'المجموع الفرعي (ر.ي)',
    'تكلفة الشحن (ر.ي)',
    'الإجمالي (ر.ي)',
    'الإجمالي (ر.س)',
    'طريقة الدفع',
    'عدد القطع',
    'المنتجات',
    'ملاحظات العميل',
    'تاريخ الإنشاء',
  ];

  const rows = orders.map((order) => {
    const statusLabel = ORDER_STATUS_LABELS[order.status] ?? order.status;
    const itemsCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const itemsSummary = order.items
      .map((item) => `${item.productNameAr}${item.variantLabelAr ? ` (${item.variantLabelAr})` : ''} × ${item.quantity}`)
      .join(' | ');
    const createdAtText = order.createdAt.replace('T', ' ').slice(0, 16);

    return [
      order.orderNumber,
      statusLabel,
      order.customerName,
      order.customerPhone,
      order.cityNameSnapshot,
      order.addressDetails,
      order.subtotalYer,
      order.shippingFeeYer,
      order.totalYer,
      order.totalSarSnapshot,
      order.paymentMethodNameSnapshot,
      itemsCount,
      itemsSummary,
      order.customerNotes,
      createdAtText,
    ];
  });

  const csvLines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = `\uFEFF${csvLines.join('\r\n')}\r\n`;
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="paradise-orders-${dateStamp}.csv"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
});

adminRoutes.get('/orders/:id', async (c) => {
  const sql = getSql();
  const rows = await sql<Row[]>`SELECT * FROM "Order" WHERE "id" = ${c.req.param('id')} LIMIT 1`;
  if (rows.length === 0) throw new AppError(404, 'الطلب غير موجود', 'NOT_FOUND');
  const [order] = await hydrateOrders(rows, { includeSignedReceipts: true });
  return c.json({ order });
});

adminRoutes.post('/orders/:id/review-receipt', async (c) => {
  const input = reviewReceiptSchema.parse(await c.req.json().catch(() => ({})));
  const updatedRow = await reviewOrderReceipt(c.req.param('id'), input, getAdminId(c));
  const [order] = await hydrateOrders([updatedRow], { includeSignedReceipts: true });
  await notifyCustomerOrderStatusChanged(
    order,
    order.status,
    input.decision === 'APPROVE' ? input.adminNote : input.rejectionReason
  ).catch(() => undefined);
  return c.json({ order });
});

adminRoutes.patch('/orders/:id/status', async (c) => {
  const input = updateOrderStatusSchema.parse(await c.req.json().catch(() => ({})));
  const updatedRow = await updateOrderStatus(c.req.param('id'), input.status, input.note, getAdminId(c));
  const [order] = await hydrateOrders([updatedRow], { includeSignedReceipts: true });
  await notifyCustomerOrderStatusChanged(order, order.status, input.note).catch(() => undefined);
  return c.json({ order });
});

// ==================== Telegram Notifications & Broadcast Center ====================
adminRoutes.get('/telegram/overview', async (c) => {
  const overview = await getTelegramOverview();
  return c.json(overview);
});

adminRoutes.put('/telegram/settings', async (c) => {
  const input = telegramSettingsSchema.parse(await c.req.json().catch(() => ({})));
  const settings = await updateTelegramSettings(input);
  return c.json({ settings });
});

adminRoutes.post('/telegram/test-admin', async (c) => {
  const result = await sendAdminTestTelegramMessage();
  return c.json(result);
});

adminRoutes.post('/telegram/broadcast', async (c) => {
  const input = telegramBroadcastSchema.parse(await c.req.json().catch(() => ({})));
  const result = await sendTelegramBroadcast(input, getAdminId(c));
  return c.json(result);
});

adminRoutes.post('/telegram/direct', async (c) => {
  const input = telegramDirectMessageSchema.parse(await c.req.json().catch(() => ({})));
  const result = await sendDirectTelegramMessage(input, getAdminId(c));
  return c.json(result);
});

// ==================== Optional Demo Catalog Importer (15 Products) ====================
adminRoutes.post('/demo-catalog/import', async (c) => {
  const sql = getSql();
  const categoryIdBySlug = new Map<string, string>();
  let categoriesCreated = 0;
  let productsCreated = 0;
  let productsSkipped = 0;

  for (const cat of DEMO_CATEGORIES) {
    const existing = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "Category" WHERE "slug" = ${cat.slug} LIMIT 1
    `;
    if (existing[0]?.id) {
      categoryIdBySlug.set(cat.slug, existing[0].id);
      continue;
    }
    const id = newId();
    await sql`
      INSERT INTO "Category" (
        "id", "nameAr", "slug", "descriptionAr", "imageUrl", "imagePublicId",
        "isActive", "sortOrder", "createdAt", "updatedAt"
      ) VALUES (
        ${id}, ${cat.nameAr}, ${cat.slug}, ${cat.descriptionAr}, ${cat.imageUrl}, NULL,
        true, ${cat.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
      )
    `;
    categoryIdBySlug.set(cat.slug, id);
    categoriesCreated += 1;
  }

  for (const prod of DEMO_PRODUCTS) {
    const existing = await sql<Array<{ id: string }>>`
      SELECT "id" FROM "Product" WHERE "slug" = ${prod.slug} LIMIT 1
    `;
    if (existing.length > 0) {
      productsSkipped += 1;
      continue;
    }
    const categoryId = categoryIdBySlug.get(prod.categorySlug);
    if (!categoryId) continue;

    const productId = newId();
    await sql.begin(async (tx) => {
      await tx`
        INSERT INTO "Product" (
          "id", "categoryId", "nameAr", "slug", "sku", "shortDescriptionAr", "descriptionAr",
          "priceYer", "compareAtPriceYer", "stock", "lowStockThreshold", "hasVariants",
          "isFeatured", "isActive", "createdAt", "updatedAt"
        ) VALUES (
          ${productId}, ${categoryId}, ${prod.nameAr}, ${prod.slug}, ${prod.sku},
          ${prod.shortDescriptionAr}, ${prod.descriptionAr}, ${prod.priceYer},
          ${prod.compareAtPriceYer}, ${prod.hasVariants ? 0 : prod.stock},
          ${prod.lowStockThreshold}, ${prod.hasVariants}, ${prod.isFeatured}, true,
          NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
        )
      `;

      await tx`
        INSERT INTO "ProductImage" (
          "id", "productId", "url", "publicId", "altAr", "isPrimary", "sortOrder", "createdAt"
        ) VALUES (
          ${newId()}, ${productId}, ${prod.imageUrl}, NULL, ${prod.nameAr},
          true, 0, NOW() AT TIME ZONE 'UTC'
        )
      `;

      if (prod.hasVariants && prod.variants?.length) {
        for (let idx = 0; idx < prod.variants.length; idx += 1) {
          const v = prod.variants[idx];
          await tx`
            INSERT INTO "ProductVariant" (
              "id", "productId", "labelAr", "attributes", "sku", "priceYer",
              "stock", "isActive", "sortOrder", "createdAt", "updatedAt"
            ) VALUES (
              ${newId()}, ${productId}, ${v.labelAr}, ${tx.json(v.attributes)},
              ${v.sku}, ${v.priceYer}, ${v.stock}, true, ${idx},
              NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
            )
          `;
        }
      }
    });
    productsCreated += 1;
  }

  return c.json({
    ok: true,
    categoriesCreated,
    productsCreated,
    productsSkipped,
  });
});

adminRoutes.delete('/demo-catalog', async (c) => {
  const sql = getSql();
  const deletedProducts = await sql<Array<{ id: string }>>`
    DELETE FROM "Product"
    WHERE "sku" LIKE 'DEMO-PRD-%'
    RETURNING "id"
  `;

  const demoSlugs = DEMO_CATEGORIES.map((cat) => cat.slug);
  const deletedCategories = await sql<Array<{ id: string }>>`
    DELETE FROM "Category" c
    WHERE c."slug" IN ${sql(demoSlugs)}
      AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."categoryId" = c."id")
    RETURNING c."id"
  `;

  return c.json({
    ok: true,
    deletedProductsCount: deletedProducts.length,
    deletedCategoriesCount: deletedCategories.length,
  });
});

adminRoutes.get('/currency-preview', (c) => {
  const parsed = currencyPreviewQuerySchema.parse({
    amountYer: c.req.query('amountYer'),
    rate: c.req.query('rate'),
    mode: c.req.query('mode'),
  });
  return c.json({
    amountYer: parsed.amountYer,
    rate: parsed.rate,
    mode: parsed.mode,
    amountSar: convertYerToSar(parsed.amountYer, parsed.rate, parsed.mode),
  });
});
