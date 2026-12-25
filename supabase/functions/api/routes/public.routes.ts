import { Hono } from 'hono';
import {
  cartValidateSchema,
  convertYerToSar,
  createOrderPayloadSchema,
  trackOrderSchema,
  type SarRoundingMode,
} from '../../_shared/index.ts';
import { getSql } from '../config/db.ts';
import { assertActiveUser, requireAuthUser } from '../lib/auth.ts';
import { getActiveStorageDriver } from '../lib/cloudinary.ts';
import { AppError } from '../lib/errors.ts';
import { assertValidImageFile, MAX_RECEIPT_BYTES } from '../lib/file-validation.ts';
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
import { checkRateLimit } from '../lib/rate-limit.ts';
import { createOrderWithReceipt, reuploadOrderReceipt } from '../services/order.service.ts';
import { getOrCreateSiteSettings } from '../services/site.service.ts';
import {
  notifyAdminLowStock,
  notifyAdminNewOrder,
  notifyAdminReceiptReuploaded,
  notifyCustomerOrderCreated,
} from '../services/telegram.service.ts';

export const publicRoutes = new Hono();

publicRoutes.get('/health', async (c) => {
  const sql = getSql();
  await sql`SELECT 1`;
  return c.json({
    status: 'ok',
    storageDriver: getActiveStorageDriver(),
    timestamp: new Date().toISOString(),
  });
});

publicRoutes.get('/site', async (c) => {
  const sql = getSql();
  const settings = await getOrCreateSiteSettings();
  const exchangeRate = Number(settings.exchangeRateYerPerSar);
  const roundingMode = settings.sarRoundingMode as SarRoundingMode;

  const [shippingZones, paymentAccounts] = await Promise.all([
    sql<Row[]>`SELECT * FROM "ShippingZone" WHERE "isActive" = true ORDER BY "sortOrder" ASC, "nameAr" ASC`,
    sql<Row[]>`SELECT * FROM "PaymentAccount" WHERE "isActive" = true ORDER BY "sortOrder" ASC, "createdAt" ASC`,
  ]);

  return c.json({
    settings: mapSiteSettings(settings),
    shippingZones: shippingZones.map((z) => mapShippingZone(z, exchangeRate, roundingMode)),
    paymentAccounts: paymentAccounts.map(mapPaymentAccount),
  });
});

publicRoutes.get('/banners', async (c) => {
  const sql = getSql();
  const banners = await sql<Row[]>`
    SELECT * FROM "Banner" WHERE "isActive" = true ORDER BY "sortOrder" ASC, "createdAt" DESC
  `;
  return c.json({ banners: banners.map(mapBanner) });
});

publicRoutes.get('/categories', async (c) => {
  const sql = getSql();
  const categories = await sql<Array<Row & { activeProductCount: string }>>`
    SELECT c.*,
      (SELECT COUNT(*)::text FROM "Product" p WHERE p."categoryId" = c."id" AND p."isActive" = true) AS "activeProductCount"
    FROM "Category" c
    WHERE c."isActive" = true
    ORDER BY c."sortOrder" ASC, c."nameAr" ASC
  `;
  return c.json({
    categories: categories.map((cat) => mapCategory(cat, Number(cat.activeProductCount ?? 0))),
  });
});

publicRoutes.get('/products', async (c) => {
  const sql = getSql();
  const settings = await getOrCreateSiteSettings();
  const exchangeRate = Number(settings.exchangeRateYerPerSar);
  const roundingMode = settings.sarRoundingMode as SarRoundingMode;

  const search = (c.req.query('search') ?? '').trim();
  const categorySlug = (c.req.query('category') ?? '').trim();
  const featured = c.req.query('featured') === 'true';
  const inStockOnly = c.req.query('inStock') === 'true';
  const rawMin = c.req.query('minPrice');
  const rawMax = c.req.query('maxPrice');
  const minPrice = rawMin !== undefined && rawMin !== '' ? Number(rawMin) : undefined;
  const maxPrice = rawMax !== undefined && rawMax !== '' ? Number(rawMax) : undefined;
  const sort = c.req.query('sort') ?? 'newest';
  const page = Math.max(1, Number(c.req.query('page')) || 1);
  const limit = Math.min(48, Math.max(1, Number(c.req.query('limit')) || 12));
  const offset = (page - 1) * limit;

  const likePattern = `%${search}%`;
  const hasMin = Number.isFinite(minPrice) && minPrice! >= 0;
  const hasMax = Number.isFinite(maxPrice) && maxPrice! > 0;
  const minFloor = hasMin ? Math.floor(minPrice!) : 0;
  const maxFloor = hasMax ? Math.floor(maxPrice!) : 0;

  const orderClause =
    sort === 'price_asc'
      ? sql`p."priceYer" ASC`
      : sort === 'price_desc'
        ? sql`p."priceYer" DESC`
        : sort === 'featured'
          ? sql`p."isFeatured" DESC, p."createdAt" DESC`
          : sql`p."createdAt" DESC`;

  const whereClause = sql`
    WHERE p."isActive" = true
      ${search ? sql`AND (p."nameAr" ILIKE ${likePattern} OR p."shortDescriptionAr" ILIKE ${likePattern} OR p."descriptionAr" ILIKE ${likePattern} OR COALESCE(p."sku", '') ILIKE ${likePattern})` : sql``}
      ${categorySlug ? sql`AND EXISTS (SELECT 1 FROM "Category" c WHERE c."id" = p."categoryId" AND c."slug" = ${categorySlug} AND c."isActive" = true)` : sql``}
      ${featured ? sql`AND p."isFeatured" = true` : sql``}
      ${hasMin ? sql`AND p."priceYer" >= ${minFloor}` : sql``}
      ${hasMax ? sql`AND p."priceYer" <= ${maxFloor}` : sql``}
      ${inStockOnly ? sql`AND ((p."hasVariants" = false AND p."stock" > 0) OR (p."hasVariants" = true AND EXISTS (SELECT 1 FROM "ProductVariant" pv WHERE pv."productId" = p."id" AND pv."isActive" = true AND pv."stock" > 0)))` : sql``}
  `;

  const [countRows, productRows] = await Promise.all([
    sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Product" p ${whereClause}`,
    sql<Row[]>`SELECT p.* FROM "Product" p ${whereClause} ORDER BY ${orderClause} LIMIT ${limit} OFFSET ${offset}`,
  ]);

  const total = Number(countRows[0]?.count ?? 0);
  const products = await hydrateProducts(productRows, exchangeRate, roundingMode);

  return c.json({
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

publicRoutes.get('/products/:slug', async (c) => {
  const sql = getSql();
  const slug = c.req.param('slug');
  const settings = await getOrCreateSiteSettings();
  const exchangeRate = Number(settings.exchangeRateYerPerSar);
  const roundingMode = settings.sarRoundingMode as SarRoundingMode;

  const prodRows = await sql<Row[]>`
    SELECT * FROM "Product" WHERE "slug" = ${slug} AND "isActive" = true LIMIT 1
  `;
  if (prodRows.length === 0) {
    throw new AppError(404, 'المنتج غير موجود', 'PRODUCT_NOT_FOUND');
  }
  const prod = prodRows[0];

  const relatedRows = await sql<Row[]>`
    SELECT * FROM "Product"
    WHERE "categoryId" = ${String(prod.categoryId)}
      AND "id" <> ${String(prod.id)}
      AND "isActive" = true
    ORDER BY "isFeatured" DESC, "createdAt" DESC
    LIMIT 4
  `;

  const [hydratedMain, hydratedRelated] = await Promise.all([
    hydrateProducts([prod], exchangeRate, roundingMode, { activeVariantsOnly: true }),
    hydrateProducts(relatedRows, exchangeRate, roundingMode, { activeVariantsOnly: true }),
  ]);

  return c.json({
    product: hydratedMain[0],
    related: hydratedRelated,
  });
});

publicRoutes.post('/cart/validate', async (c) => {
  const sql = getSql();
  const body = await c.req.json().catch(() => ({}));
  const input = cartValidateSchema.parse(body);
  const settings = await getOrCreateSiteSettings();
  const exchangeRate = Number(settings.exchangeRateYerPerSar);
  const roundingMode = settings.sarRoundingMode as SarRoundingMode;

  const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
  const prodRows =
    productIds.length > 0
      ? await sql<Row[]>`SELECT * FROM "Product" WHERE "id" IN ${sql(productIds)}`
      : [];
  const hydrated = await hydrateProducts(prodRows, exchangeRate, roundingMode);
  const productMap = new Map(hydrated.map((p) => [p.id, p]));

  const validated = input.items.map((item) => {
    const product = productMap.get(item.productId);
    if (!product || !product.isActive) {
      return {
        productId: item.productId,
        variantId: item.variantId ?? null,
        isAvailable: false,
        unitPriceYer: 0,
        unitPriceSar: 0,
        maxStock: 0,
        reason: 'PRODUCT_UNAVAILABLE',
      };
    }

    if (product.hasVariants) {
      const variant = item.variantId
        ? product.variants.find((v) => v.id === item.variantId && v.isActive)
        : undefined;
      if (!variant) {
        return {
          productId: product.id,
          variantId: item.variantId ?? null,
          slug: product.slug,
          nameAr: product.nameAr,
          imageUrl: product.primaryImageUrl,
          isAvailable: false,
          unitPriceYer: product.priceYer,
          unitPriceSar: convertYerToSar(product.priceYer, exchangeRate, roundingMode),
          maxStock: 0,
          reason: 'VARIANT_UNAVAILABLE',
        };
      }
      return {
        productId: product.id,
        variantId: variant.id,
        slug: product.slug,
        nameAr: product.nameAr,
        variantLabelAr: variant.labelAr,
        imageUrl: product.primaryImageUrl,
        isAvailable: variant.stock > 0,
        unitPriceYer: variant.effectivePriceYer,
        unitPriceSar: variant.effectivePriceSar,
        maxStock: variant.stock,
        reason: variant.stock > 0 ? null : 'OUT_OF_STOCK',
      };
    }

    return {
      productId: product.id,
      variantId: null,
      slug: product.slug,
      nameAr: product.nameAr,
      variantLabelAr: null,
      imageUrl: product.primaryImageUrl,
      isAvailable: product.stock > 0,
      unitPriceYer: product.priceYer,
      unitPriceSar: product.priceSar,
      maxStock: product.stock,
      reason: product.stock > 0 ? null : 'OUT_OF_STOCK',
    };
  });

  return c.json({ items: validated });
});

publicRoutes.post('/orders', async (c) => {
  checkRateLimit(c, 'order', 25, 10 * 60 * 1000, 'تم تجاوز الحد المسموح للطلبات المؤقتة، حاول بعد قليل');
  const user = await requireAuthUser(c);
  assertActiveUser(user);

  const form = await c.req.formData();
  const receiptFile = form.get('receipt');
  const validatedFile = await assertValidImageFile(
    receiptFile instanceof File ? receiptFile : null,
    MAX_RECEIPT_BYTES,
    'صورة إيصال التحويل'
  );

  const rawItemsValue = form.get('items');
  let rawItems: unknown = rawItemsValue;
  if (typeof rawItemsValue === 'string') {
    try {
      rawItems = JSON.parse(rawItemsValue);
    } catch {
      throw new AppError(400, 'بيانات عناصر السلة غير صالحة', 'INVALID_ITEMS');
    }
  }

  const field = (key: string) => {
    const v = form.get(key);
    return typeof v === 'string' ? v : '';
  };

  const payload = createOrderPayloadSchema.parse({
    customerName: field('customerName') || user.name,
    customerPhone: field('customerPhone') || user.phone,
    shippingZoneId: field('shippingZoneId'),
    addressDetails: field('addressDetails'),
    customerNotes: field('customerNotes'),
    paymentAccountId: field('paymentAccountId'),
    senderName: field('senderName'),
    transferReference: field('transferReference'),
    items: rawItems,
  });

  const orderRow = await createOrderWithReceipt({
    payload,
    userId: user.id,
    receiptBytes: validatedFile.bytes,
    receiptFormat: validatedFile.format,
  });

  const [order] = await hydrateOrders([orderRow], { includeSignedReceipts: false });

  // Fire non-blocking Telegram notifications (customer confirmation, admin alert, low-stock alert)
  try {
    const sql = getSql();
    const lowStockAlerts: Array<{ nameAr: string; variantLabelAr?: string | null; remaining: number }> = [];
    for (const item of order.items) {
      if (item.variantId) {
        const vRows = await sql<Array<{ stock: number; lowStockThreshold: number }>>`
          SELECT v."stock", p."lowStockThreshold"
          FROM "ProductVariant" v
          INNER JOIN "Product" p ON p."id" = v."productId"
          WHERE v."id" = ${item.variantId}
          LIMIT 1
        `;
        const row = vRows[0];
        if (row && Number(row.stock) <= Number(row.lowStockThreshold)) {
          lowStockAlerts.push({
            nameAr: item.productNameAr,
            variantLabelAr: item.variantLabelAr,
            remaining: Number(row.stock),
          });
        }
      } else if (item.productId) {
        const pRows = await sql<Array<{ stock: number; lowStockThreshold: number }>>`
          SELECT "stock", "lowStockThreshold" FROM "Product" WHERE "id" = ${item.productId} LIMIT 1
        `;
        const row = pRows[0];
        if (row && Number(row.stock) <= Number(row.lowStockThreshold)) {
          lowStockAlerts.push({
            nameAr: item.productNameAr,
            remaining: Number(row.stock),
          });
        }
      }
    }
    await Promise.allSettled([
      notifyCustomerOrderCreated(order),
      notifyAdminNewOrder(order),
      lowStockAlerts.length > 0 ? notifyAdminLowStock(lowStockAlerts) : Promise.resolve(),
    ]);
  } catch (err) {
    console.error('Order Telegram notification dispatch failed:', err);
  }

  return c.json({ order }, 201);
});

publicRoutes.post('/orders/track', async (c) => {
  checkRateLimit(c, 'track', 40, 10 * 60 * 1000, 'طلبات متكررة جداً، يرجى الانتظار قليلاً');
  const user = await requireAuthUser(c);
  assertActiveUser(user);

  const body = await c.req.json().catch(() => ({}));
  const input = trackOrderSchema.parse(body);

  const sql = getSql();
  const rows =
    user.role === 'ADMIN'
      ? await sql<Row[]>`SELECT * FROM "Order" WHERE "orderNumber" = ${input.orderNumber} LIMIT 1`
      : await sql<Row[]>`SELECT * FROM "Order" WHERE "orderNumber" = ${input.orderNumber} AND "userId" = ${user.id} LIMIT 1`;

  if (rows.length === 0) {
    throw new AppError(404, 'لم يتم العثور على طلب مطابق ضمن حسابك', 'ORDER_NOT_FOUND');
  }

  const [order] = await hydrateOrders(rows, { includeSignedReceipts: false });
  return c.json({ order });
});

publicRoutes.post('/orders/:orderNumber/receipt', async (c) => {
  checkRateLimit(c, 'order', 25, 10 * 60 * 1000, 'تم تجاوز الحد المسموح للطلبات المؤقتة، حاول بعد قليل');
  const user = await requireAuthUser(c);
  assertActiveUser(user);

  const form = await c.req.formData();
  const receiptFile = form.get('receipt');
  const validatedFile = await assertValidImageFile(
    receiptFile instanceof File ? receiptFile : null,
    MAX_RECEIPT_BYTES,
    'صورة الإيصال الجديد'
  );

  const senderRaw = form.get('senderName');
  const refRaw = form.get('transferReference');

  const orderRow = await reuploadOrderReceipt({
    orderNumber: c.req.param('orderNumber'),
    userId: user.id,
    isAdmin: user.role === 'ADMIN',
    senderName: typeof senderRaw === 'string' ? senderRaw.trim().slice(0, 120) : '',
    transferReference: typeof refRaw === 'string' ? refRaw.trim().slice(0, 100) : '',
    receiptBytes: validatedFile.bytes,
    receiptFormat: validatedFile.format,
  });

  const [order] = await hydrateOrders([orderRow], { includeSignedReceipts: false });
  await notifyAdminReceiptReuploaded(order).catch(() => undefined);
  return c.json({ order });
});

publicRoutes.get('/account/orders', async (c) => {
  const user = await requireAuthUser(c);
  const sql = getSql();
  const rows = await sql<Row[]>`
    SELECT * FROM "Order" WHERE "userId" = ${user.id} ORDER BY "createdAt" DESC
  `;
  const orders = await hydrateOrders(rows, { includeSignedReceipts: false });
  return c.json({ orders });
});

publicRoutes.get('/orders/:orderNumber/invoice', async (c) => {
  const user = await requireAuthUser(c);
  const orderNumber = c.req.param('orderNumber').trim().toUpperCase();
  const sql = getSql();
  const rows = await sql<Row[]>`
    SELECT * FROM "Order" WHERE "orderNumber" = ${orderNumber} LIMIT 1
  `;
  if (rows.length === 0) {
    throw new AppError(404, 'لم يتم العثور على الفاتورة المطلوبة', 'ORDER_NOT_FOUND');
  }
  const rawOrder = rows[0];
  if (user.role !== 'ADMIN' && String(rawOrder.userId) !== user.id) {
    throw new AppError(403, 'غير مصرح لك بعرض هذه الفاتورة', 'FORBIDDEN');
  }
  const [order] = await hydrateOrders([rawOrder], { includeSignedReceipts: false });
  return c.json({ order });
});
