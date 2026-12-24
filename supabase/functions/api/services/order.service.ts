import {
  canTransitionOrderStatus,
  convertYerToSar,
  RESTOCK_ON_CANCEL_FROM,
  type CreateOrderPayload,
  type OrderStatus,
  type ReviewReceiptInput,
  type SarRoundingMode,
} from '../../_shared/index.ts';
import { getSql, isPgUniqueViolation, newId, type DbClient } from '../config/db.ts';
import { deleteStoredAsset, uploadPrivateReceipt } from '../lib/cloudinary.ts';
import { AppError } from '../lib/errors.ts';
import type { DetectedImageFormat } from '../lib/file-validation.ts';
import type { Row } from '../lib/mappers.ts';

function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const buf = new Uint8Array(3);
  crypto.getRandomValues(buf);
  const rand = Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `PRD-${y}${m}${d}-${rand}`;
}

async function restoreOrderStockTx(tx: DbClient, orderId: string): Promise<boolean> {
  const locked = await tx<Array<{ id: string }>>`
    UPDATE "Order"
    SET "stockRestored" = true, "updatedAt" = NOW() AT TIME ZONE 'UTC'
    WHERE "id" = ${orderId} AND "stockRestored" = false
    RETURNING "id"
  `;
  if (locked.length === 0) return false;

  const items = await tx<Array<{ variantId: string | null; productId: string | null; quantity: number }>>`
    SELECT "variantId", "productId", "quantity" FROM "OrderItem" WHERE "orderId" = ${orderId}
  `;
  for (const item of items) {
    if (item.variantId) {
      await tx`
        UPDATE "ProductVariant"
        SET "stock" = "stock" + ${Number(item.quantity)}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${item.variantId}
      `;
    } else if (item.productId) {
      await tx`
        UPDATE "Product"
        SET "stock" = "stock" + ${Number(item.quantity)}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${item.productId}
      `;
    }
  }
  return true;
}

export async function createOrderWithReceipt(params: {
  payload: CreateOrderPayload;
  userId: string;
  receiptBytes: Uint8Array;
  receiptFormat: DetectedImageFormat;
}): Promise<Row> {
  const { payload, userId, receiptBytes, receiptFormat } = params;
  const sql = getSql();

  const consolidated = new Map<string, { productId: string; variantId: string | null; quantity: number }>();
  for (const rawItem of payload.items) {
    const key = `${rawItem.productId}:${rawItem.variantId ?? 'BASE'}`;
    const existing = consolidated.get(key);
    if (existing) {
      existing.quantity += rawItem.quantity;
      if (existing.quantity > 99) {
        throw new AppError(400, 'الحد الأقصى للكمية من نفس المنتج في الطلب الواحد هو 99 قطعة', 'MAX_ITEM_QUANTITY');
      }
    } else {
      consolidated.set(key, {
        productId: rawItem.productId,
        variantId: rawItem.variantId ?? null,
        quantity: rawItem.quantity,
      });
    }
  }
  const requestedItems = Array.from(consolidated.values());

  let uploadedReceipt: { publicId: string; provider: string; format: string } | null = null;
  try {
    const [preZones, preAccounts] = await Promise.all([
      sql<Row[]>`SELECT "id" FROM "ShippingZone" WHERE "id" = ${payload.shippingZoneId} AND "isActive" = true LIMIT 1`,
      sql<Row[]>`SELECT "id" FROM "PaymentAccount" WHERE "id" = ${payload.paymentAccountId} AND "isActive" = true LIMIT 1`,
    ]);
    if (preZones.length === 0) {
      throw new AppError(400, 'منطقة الشحن المختارة غير متاحة', 'INVALID_SHIPPING_ZONE');
    }
    if (preAccounts.length === 0) {
      throw new AppError(400, 'حساب الدفع المختار غير متاح', 'INVALID_PAYMENT_ACCOUNT');
    }

    uploadedReceipt = await uploadPrivateReceipt(receiptBytes, receiptFormat);

    const createdOrder = await sql.begin(async (tx) => {
      const settingsRows = await tx<Row[]>`SELECT * FROM "SiteSettings" WHERE "id" = 1 LIMIT 1`;
      const settings = settingsRows[0];
      if (!settings) {
        throw new AppError(500, 'إعدادات المتجر غير مهيأة بعد', 'SETTINGS_MISSING');
      }

      const exchangeRate = Number(settings.exchangeRateYerPerSar);
      const roundingMode = settings.sarRoundingMode as SarRoundingMode;

      const zoneRows = await tx<Row[]>`SELECT * FROM "ShippingZone" WHERE "id" = ${payload.shippingZoneId} AND "isActive" = true LIMIT 1`;
      const shippingZone = zoneRows[0];
      if (!shippingZone) {
        throw new AppError(400, 'منطقة الشحن المختارة غير متاحة', 'INVALID_SHIPPING_ZONE');
      }

      const accountRows = await tx<Row[]>`SELECT * FROM "PaymentAccount" WHERE "id" = ${payload.paymentAccountId} AND "isActive" = true LIMIT 1`;
      const paymentAccount = accountRows[0];
      if (!paymentAccount) {
        throw new AppError(400, 'حساب الدفع المختار غير متاح', 'INVALID_PAYMENT_ACCOUNT');
      }

      let subtotalYer = 0;
      const itemsToInsert: Array<{
        productId: string;
        variantId: string | null;
        productNameAr: string;
        variantLabelAr: string | null;
        imageUrl: string | null;
        sku: string | null;
        unitPriceYer: number;
        unitPriceSar: number;
        quantity: number;
        lineTotalYer: number;
        lineTotalSar: number;
      }> = [];

      for (const reqItem of requestedItems) {
        const prodRows = await tx<Row[]>`SELECT * FROM "Product" WHERE "id" = ${reqItem.productId} AND "isActive" = true LIMIT 1`;
        const product = prodRows[0];
        if (!product) {
          throw new AppError(404, 'أحد المنتجات في سلتك لم يعد متاحاً', 'PRODUCT_UNAVAILABLE');
        }

        const primaryImgs = await tx<Array<{ url: string }>>`
          SELECT "url" FROM "ProductImage"
          WHERE "productId" = ${reqItem.productId}
          ORDER BY "isPrimary" DESC, "sortOrder" ASC
          LIMIT 1
        `;
        const primaryImageUrl = primaryImgs[0]?.url ?? null;

        if (product.hasVariants) {
          if (!reqItem.variantId) {
            throw new AppError(
              400,
              `يرجى اختيار الخيار (المقاس/اللون) للمنتج: ${String(product.nameAr)}`,
              'VARIANT_REQUIRED'
            );
          }

          const varRows = await tx<Row[]>`
            SELECT * FROM "ProductVariant"
            WHERE "id" = ${reqItem.variantId} AND "productId" = ${reqItem.productId} AND "isActive" = true
            LIMIT 1
          `;
          const variant = varRows[0];
          if (!variant) {
            throw new AppError(
              404,
              `الخيار المطلوب للمنتج ${String(product.nameAr)} غير متوفر`,
              'VARIANT_UNAVAILABLE'
            );
          }

          const dec = await tx<Array<{ id: string }>>`
            UPDATE "ProductVariant"
            SET "stock" = "stock" - ${reqItem.quantity}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
            WHERE "id" = ${String(variant.id)} AND "isActive" = true AND "stock" >= ${reqItem.quantity}
            RETURNING "id"
          `;
          if (dec.length === 0) {
            throw new AppError(
              409,
              `الكمية المطلوبة غير متوفرة حالياً للمنتج: ${String(product.nameAr)} (${String(variant.labelAr)})`,
              'INSUFFICIENT_STOCK'
            );
          }

          const unitPriceYer =
            variant.priceYer !== null && variant.priceYer !== undefined
              ? Number(variant.priceYer)
              : Number(product.priceYer);
          const lineTotalYer = unitPriceYer * reqItem.quantity;
          subtotalYer += lineTotalYer;

          itemsToInsert.push({
            productId: String(product.id),
            variantId: String(variant.id),
            productNameAr: String(product.nameAr),
            variantLabelAr: String(variant.labelAr),
            imageUrl: primaryImageUrl,
            sku: (variant.sku as string | null) ?? (product.sku as string | null) ?? null,
            unitPriceYer,
            unitPriceSar: convertYerToSar(unitPriceYer, exchangeRate, roundingMode),
            quantity: reqItem.quantity,
            lineTotalYer,
            lineTotalSar: convertYerToSar(lineTotalYer, exchangeRate, roundingMode),
          });
        } else {
          const dec = await tx<Array<{ id: string }>>`
            UPDATE "Product"
            SET "stock" = "stock" - ${reqItem.quantity}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
            WHERE "id" = ${String(product.id)} AND "isActive" = true AND "stock" >= ${reqItem.quantity}
            RETURNING "id"
          `;
          if (dec.length === 0) {
            throw new AppError(
              409,
              `الكمية المطلوبة غير متوفرة حالياً للمنتج: ${String(product.nameAr)}`,
              'INSUFFICIENT_STOCK'
            );
          }

          const unitPriceYer = Number(product.priceYer);
          const lineTotalYer = unitPriceYer * reqItem.quantity;
          subtotalYer += lineTotalYer;

          itemsToInsert.push({
            productId: String(product.id),
            variantId: null,
            productNameAr: String(product.nameAr),
            variantLabelAr: null,
            imageUrl: primaryImageUrl,
            sku: (product.sku as string | null) ?? null,
            unitPriceYer,
            unitPriceSar: convertYerToSar(unitPriceYer, exchangeRate, roundingMode),
            quantity: reqItem.quantity,
            lineTotalYer,
            lineTotalSar: convertYerToSar(lineTotalYer, exchangeRate, roundingMode),
          });
        }
      }

      const threshold =
        settings.freeShippingThresholdYer === null || settings.freeShippingThresholdYer === undefined
          ? null
          : Number(settings.freeShippingThresholdYer);
      const qualifiesFreeShipping = threshold !== null && threshold > 0 && subtotalYer >= threshold;
      const shippingFeeYer = qualifiesFreeShipping ? 0 : Number(shippingZone.feeYer);
      const totalYer = subtotalYer + shippingFeeYer;

      const subtotalSarSnapshot = convertYerToSar(subtotalYer, exchangeRate, roundingMode);
      const shippingFeeSarSnapshot = convertYerToSar(shippingFeeYer, exchangeRate, roundingMode);
      const totalSarSnapshot = convertYerToSar(totalYer, exchangeRate, roundingMode);

      let orderRow: Row | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const orderNumber = generateOrderNumber();
        const orderId = newId();
        try {
          const inserted = await tx<Row[]>`
            INSERT INTO "Order" (
              "id", "orderNumber", "userId", "status", "customerName", "customerPhone",
              "shippingZoneId", "cityNameSnapshot", "addressDetails", "customerNotes",
              "subtotalYer", "shippingFeeYer", "totalYer", "exchangeRateSnapshot",
              "sarRoundingModeSnapshot", "subtotalSarSnapshot", "shippingFeeSarSnapshot",
              "totalSarSnapshot", "paymentAccountId", "paymentMethodNameSnapshot",
              "paymentAccountSnapshot", "paymentCurrencySnapshot", "stockRestored",
              "adminNotes", "createdAt", "updatedAt"
            ) VALUES (
              ${orderId}, ${orderNumber}, ${userId}, 'PENDING_PAYMENT_REVIEW',
              ${payload.customerName}, ${payload.customerPhone}, ${String(shippingZone.id)},
              ${String(shippingZone.nameAr)}, ${payload.addressDetails}, ${payload.customerNotes},
              ${subtotalYer}, ${shippingFeeYer}, ${totalYer}, ${exchangeRate},
              ${roundingMode}, ${subtotalSarSnapshot}, ${shippingFeeSarSnapshot},
              ${totalSarSnapshot}, ${String(paymentAccount.id)}, ${String(paymentAccount.nameAr)},
              ${String(paymentAccount.accountNumber)}, ${String(paymentAccount.currency)},
              false, '', NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
            )
            RETURNING *
          `;
          orderRow = inserted[0];
          break;
        } catch (err) {
          if (isPgUniqueViolation(err) && attempt < 2) continue;
          throw err;
        }
      }

      if (!orderRow) {
        throw new AppError(500, 'تعذر توليد رقم طلب فريد، حاول مرة أخرى', 'ORDER_NUMBER_CONFLICT');
      }

      const orderId = String(orderRow.id);
      for (const item of itemsToInsert) {
        await tx`
          INSERT INTO "OrderItem" (
            "id", "orderId", "productId", "variantId", "productNameAr", "variantLabelAr",
            "imageUrl", "sku", "unitPriceYer", "unitPriceSar", "quantity", "lineTotalYer", "lineTotalSar"
          ) VALUES (
            ${newId()}, ${orderId}, ${item.productId}, ${item.variantId}, ${item.productNameAr},
            ${item.variantLabelAr}, ${item.imageUrl}, ${item.sku}, ${item.unitPriceYer},
            ${item.unitPriceSar}, ${item.quantity}, ${item.lineTotalYer}, ${item.lineTotalSar}
          )
        `;
      }

      await tx`
        INSERT INTO "PaymentReceipt" (
          "id", "orderId", "storageProvider", "publicId", "format",
          "status", "rejectionReason", "senderName", "transferReference", "uploadedAt"
        ) VALUES (
          ${newId()}, ${orderId}, ${uploadedReceipt!.provider}, ${uploadedReceipt!.publicId},
          ${uploadedReceipt!.format}, 'PENDING', '', ${payload.senderName},
          ${payload.transferReference}, NOW() AT TIME ZONE 'UTC'
        )
      `;

      await tx`
        INSERT INTO "OrderStatusHistory" (
          "id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt"
        ) VALUES (
          ${newId()}, ${orderId}, NULL, 'PENDING_PAYMENT_REVIEW',
          'تم إنشاء الطلب وحجز المخزون بانتظار مراجعة إيصال الدفع',
          ${userId}, NOW() AT TIME ZONE 'UTC'
        )
      `;

      return orderRow;
    });

    return createdOrder;
  } catch (err) {
    if (uploadedReceipt) {
      await deleteStoredAsset(uploadedReceipt.publicId, 'authenticated');
    }
    throw err;
  }
}

export async function reuploadOrderReceipt(params: {
  orderNumber: string;
  userId: string;
  isAdmin?: boolean;
  senderName: string;
  transferReference: string;
  receiptBytes: Uint8Array;
  receiptFormat: DetectedImageFormat;
}): Promise<Row> {
  const sql = getSql();
  const normalizedNum = params.orderNumber.toUpperCase();
  const existingRows = params.isAdmin
    ? await sql<Row[]>`SELECT * FROM "Order" WHERE "orderNumber" = ${normalizedNum} LIMIT 1`
    : await sql<Row[]>`SELECT * FROM "Order" WHERE "orderNumber" = ${normalizedNum} AND "userId" = ${params.userId} LIMIT 1`;

  const existing = existingRows[0];
  if (!existing) {
    throw new AppError(404, 'لم يتم العثور على طلب مطابق ضمن حسابك', 'ORDER_NOT_FOUND');
  }
  if (existing.status !== 'RECEIPT_REJECTED_RETRY') {
    throw new AppError(
      400,
      'لا يمكن إعادة رفع الإيصال إلا للطلبات المرفوض إيصالها مع إتاحة إعادة الرفع',
      'RECEIPT_RETRY_NOT_ALLOWED'
    );
  }

  const uploaded = await uploadPrivateReceipt(params.receiptBytes, params.receiptFormat);
  try {
    return await sql.begin(async (tx) => {
      const guard = await tx<Row[]>`
        UPDATE "Order"
        SET "status" = 'PENDING_PAYMENT_REVIEW', "updatedAt" = NOW() AT TIME ZONE 'UTC'
        WHERE "id" = ${String(existing.id)} AND "status" = 'RECEIPT_REJECTED_RETRY'
        RETURNING *
      `;
      if (guard.length === 0) {
        throw new AppError(409, 'تغيرت حالة الطلب، يرجى تحديث الصفحة', 'ORDER_STATE_CONFLICT');
      }

      await tx`
        INSERT INTO "PaymentReceipt" (
          "id", "orderId", "storageProvider", "publicId", "format",
          "status", "rejectionReason", "senderName", "transferReference", "uploadedAt"
        ) VALUES (
          ${newId()}, ${String(existing.id)}, ${uploaded.provider}, ${uploaded.publicId},
          ${uploaded.format}, 'PENDING', '', ${params.senderName},
          ${params.transferReference}, NOW() AT TIME ZONE 'UTC'
        )
      `;

      await tx`
        INSERT INTO "OrderStatusHistory" (
          "id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt"
        ) VALUES (
          ${newId()}, ${String(existing.id)}, 'RECEIPT_REJECTED_RETRY', 'PENDING_PAYMENT_REVIEW',
          'قام العميل بإعادة رفع إيصال تحويل جديد', ${params.userId}, NOW() AT TIME ZONE 'UTC'
        )
      `;

      return guard[0];
    });
  } catch (err) {
    await deleteStoredAsset(uploaded.publicId, 'authenticated');
    throw err;
  }
}

export async function reviewOrderReceipt(
  orderId: string,
  input: ReviewReceiptInput,
  adminUserId: string
): Promise<Row> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    const orderRows = await tx<Row[]>`SELECT * FROM "Order" WHERE "id" = ${orderId} LIMIT 1`;
    const order = orderRows[0];
    if (!order) {
      throw new AppError(404, 'الطلب غير موجود', 'ORDER_NOT_FOUND');
    }
    if (order.status !== 'PENDING_PAYMENT_REVIEW') {
      throw new AppError(
        400,
        'لا يمكن مراجعة الإيصال إلا عندما يكون الطلب في حالة بانتظار مراجعة الدفع',
        'INVALID_ORDER_STATUS'
      );
    }

    const receiptRows = await tx<Row[]>`
      SELECT * FROM "PaymentReceipt" WHERE "orderId" = ${orderId} ORDER BY "uploadedAt" DESC LIMIT 1
    `;
    const latestReceipt = receiptRows[0];
    if (!latestReceipt) {
      throw new AppError(400, 'لا يوجد إيصال مرفق لهذا الطلب', 'RECEIPT_NOT_FOUND');
    }

    const targetOrderStatus: OrderStatus =
      input.decision === 'APPROVE'
        ? 'CONFIRMED'
        : input.decision === 'REJECT_RETRY'
          ? 'RECEIPT_REJECTED_RETRY'
          : 'CANCELLED';

    const nextNotes = input.adminNote || String(order.adminNotes ?? '');
    const cas = await tx<Row[]>`
      UPDATE "Order"
      SET "status" = ${targetOrderStatus}, "adminNotes" = ${nextNotes}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${orderId} AND "status" = 'PENDING_PAYMENT_REVIEW'
      RETURNING *
    `;
    if (cas.length === 0) {
      throw new AppError(409, 'تمت مراجعة هذا الطلب بالفعل بواسطة جلسة أخرى', 'ORDER_STATE_CONFLICT');
    }

    if (input.decision === 'APPROVE') {
      await tx`
        UPDATE "PaymentReceipt"
        SET "status" = 'APPROVED', "rejectionReason" = '', "reviewedAt" = NOW() AT TIME ZONE 'UTC', "reviewedById" = ${adminUserId}
        WHERE "id" = ${String(latestReceipt.id)}
      `;
      await tx`
        INSERT INTO "OrderStatusHistory" ("id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt")
        VALUES (${newId()}, ${orderId}, 'PENDING_PAYMENT_REVIEW', 'CONFIRMED', ${input.adminNote || 'تم قبول إيصال الدفع وتأكيد الطلب'}, ${adminUserId}, NOW() AT TIME ZONE 'UTC')
      `;
    } else if (input.decision === 'REJECT_RETRY') {
      await tx`
        UPDATE "PaymentReceipt"
        SET "status" = 'REJECTED_RETRY', "rejectionReason" = ${input.rejectionReason}, "reviewedAt" = NOW() AT TIME ZONE 'UTC', "reviewedById" = ${adminUserId}
        WHERE "id" = ${String(latestReceipt.id)}
      `;
      await tx`
        INSERT INTO "OrderStatusHistory" ("id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt")
        VALUES (${newId()}, ${orderId}, 'PENDING_PAYMENT_REVIEW', 'RECEIPT_REJECTED_RETRY', ${`تم طلب إعادة رفع الإيصال: ${input.rejectionReason}`}, ${adminUserId}, NOW() AT TIME ZONE 'UTC')
      `;
    } else {
      await tx`
        UPDATE "PaymentReceipt"
        SET "status" = 'REJECTED_FINAL', "rejectionReason" = ${input.rejectionReason}, "reviewedAt" = NOW() AT TIME ZONE 'UTC', "reviewedById" = ${adminUserId}
        WHERE "id" = ${String(latestReceipt.id)}
      `;
      await restoreOrderStockTx(tx, orderId);
      await tx`
        INSERT INTO "OrderStatusHistory" ("id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt")
        VALUES (${newId()}, ${orderId}, 'PENDING_PAYMENT_REVIEW', 'CANCELLED', ${`رفض نهائي وإلغاء الطلب مع إعادة المخزون: ${input.rejectionReason}`}, ${adminUserId}, NOW() AT TIME ZONE 'UTC')
      `;
    }

    const updatedRows = await tx<Row[]>`SELECT * FROM "Order" WHERE "id" = ${orderId} LIMIT 1`;
    return updatedRows[0];
  });
}

export async function updateOrderStatus(
  orderId: string,
  targetStatus: OrderStatus,
  note: string,
  adminUserId: string
): Promise<Row> {
  const sql = getSql();
  return sql.begin(async (tx) => {
    const orderRows = await tx<Row[]>`SELECT * FROM "Order" WHERE "id" = ${orderId} LIMIT 1`;
    const order = orderRows[0];
    if (!order) {
      throw new AppError(404, 'الطلب غير موجود', 'ORDER_NOT_FOUND');
    }
    const currentStatus = order.status as OrderStatus;
    if (currentStatus === targetStatus) return order;

    if (!canTransitionOrderStatus(currentStatus, targetStatus)) {
      throw new AppError(
        400,
        `لا يمكن تحويل حالة الطلب من ${currentStatus} إلى ${targetStatus}`,
        'INVALID_STATUS_TRANSITION'
      );
    }

    const cas = await tx<Row[]>`
      UPDATE "Order"
      SET "status" = ${targetStatus}, "updatedAt" = NOW() AT TIME ZONE 'UTC'
      WHERE "id" = ${orderId} AND "status" = ${currentStatus}
      RETURNING *
    `;
    if (cas.length === 0) {
      throw new AppError(409, 'تغيرت حالة الطلب مؤخراً، يرجى تحديث الصفحة', 'ORDER_STATE_CONFLICT');
    }

    let restockMessage = '';
    if (targetStatus === 'CANCELLED' && RESTOCK_ON_CANCEL_FROM.includes(currentStatus)) {
      const restored = await restoreOrderStockTx(tx, orderId);
      if (restored) restockMessage = ' (تمت إعادة المخزون)';
    }

    await tx`
      INSERT INTO "OrderStatusHistory" ("id", "orderId", "fromStatus", "toStatus", "note", "changedById", "createdAt")
      VALUES (${newId()}, ${orderId}, ${currentStatus}, ${targetStatus}, ${`${note || 'تحديث حالة الطلب'}${restockMessage}`}, ${adminUserId}, NOW() AT TIME ZONE 'UTC')
    `;

    const updatedRows = await tx<Row[]>`SELECT * FROM "Order" WHERE "id" = ${orderId} LIMIT 1`;
    return updatedRows[0];
  });
}
