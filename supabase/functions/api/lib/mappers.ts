import {
  convertYerToSar,
  type BannerDTO,
  type CategoryDTO,
  type OrderStatus,
  type PaymentAccountDTO,
  type ProductDTO,
  type ProductVariantDTO,
  type ReceiptStatus,
  type SarRoundingMode,
  type ShippingZoneDTO,
  type SiteConfigDTO,
} from '../../_shared/index.ts';
import { getSql, toDate, toIso, type DbClient } from '../config/db.ts';
import { getSignedReceiptUrl } from './cloudinary.ts';

export type Row = Record<string, unknown>;

export function mapSiteSettings(row: Row): SiteConfigDTO {
  const rawSocial = row.socialLinks;
  const socialLinks =
    rawSocial && typeof rawSocial === 'object' && !Array.isArray(rawSocial)
      ? (rawSocial as SiteConfigDTO['socialLinks'])
      : {};

  return {
    id: Number(row.id),
    storeNameAr: String(row.storeNameAr),
    storeNameEn: String(row.storeNameEn),
    taglineAr: String(row.taglineAr),
    descriptionAr: String(row.descriptionAr),
    logoUrl: (row.logoUrl as string | null) ?? null,
    faviconUrl: (row.faviconUrl as string | null) ?? null,
    ogImageUrl: (row.ogImageUrl as string | null) ?? null,
    announcementEnabled: Boolean(row.announcementEnabled),
    announcementText: String(row.announcementText),
    announcementLink: (row.announcementLink as string | null) ?? null,
    contactPhone: String(row.contactPhone),
    contactWhatsappDisplay: String(row.contactWhatsappDisplay),
    contactEmail: String(row.contactEmail),
    addressAr: String(row.addressAr),
    workingHoursAr: String(row.workingHoursAr),
    socialLinks,
    footerAboutAr: String(row.footerAboutAr),
    copyrightText: String(row.copyrightText),
    shippingPolicyAr: String(row.shippingPolicyAr),
    returnPolicyAr: String(row.returnPolicyAr),
    exchangeRateYerPerSar: Number(row.exchangeRateYerPerSar),
    sarRoundingMode: row.sarRoundingMode as SarRoundingMode,
    showSarEquivalent: Boolean(row.showSarEquivalent),
    primaryCurrencyLabel: String(row.primaryCurrencyLabel),
    secondaryCurrencyLabel: String(row.secondaryCurrencyLabel),
    freeShippingThresholdYer:
      row.freeShippingThresholdYer === null || row.freeShippingThresholdYer === undefined
        ? null
        : Number(row.freeShippingThresholdYer),
    seoTitle: String(row.seoTitle),
    seoDescription: String(row.seoDescription),
    heroBadgeAr: String(row.heroBadgeAr),
    heroTitleAr: String(row.heroTitleAr),
    heroSubtitleAr: String(row.heroSubtitleAr),
    heroCtaTextAr: String(row.heroCtaTextAr),
    heroCtaLink: (row.heroCtaLink as string | null) ?? null,
    updatedAt: toIso(row.updatedAt as string | Date),
  };
}

export function mapShippingZone(
  row: Row,
  exchangeRate: number,
  roundingMode: SarRoundingMode
): ShippingZoneDTO {
  const feeYer = Number(row.feeYer);
  return {
    id: String(row.id),
    nameAr: String(row.nameAr),
    feeYer,
    feeSar: convertYerToSar(feeYer, exchangeRate, roundingMode),
    estimatedDaysAr: String(row.estimatedDaysAr),
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder),
  };
}

export function mapPaymentAccount(row: Row): PaymentAccountDTO {
  return {
    id: String(row.id),
    nameAr: String(row.nameAr),
    type: row.type as 'BANK' | 'WALLET',
    accountHolder: String(row.accountHolder),
    accountNumber: String(row.accountNumber),
    currency: row.currency as 'YER' | 'SAR',
    instructionsAr: String(row.instructionsAr),
    logoUrl: (row.logoUrl as string | null) ?? null,
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder),
  };
}

export function mapBanner(row: Row): BannerDTO {
  return {
    id: String(row.id),
    titleAr: String(row.titleAr),
    subtitleAr: String(row.subtitleAr),
    badgeAr: String(row.badgeAr),
    ctaTextAr: String(row.ctaTextAr),
    ctaLink: (row.ctaLink as string | null) ?? null,
    imageUrl: String(row.imageUrl),
    mobileImageUrl: (row.mobileImageUrl as string | null) ?? null,
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder),
  };
}

export function mapCategory(row: Row, productCount?: number): CategoryDTO {
  return {
    id: String(row.id),
    nameAr: String(row.nameAr),
    slug: String(row.slug),
    descriptionAr: String(row.descriptionAr),
    imageUrl: (row.imageUrl as string | null) ?? null,
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder),
    productCount,
  };
}

export function mapProductRow(
  product: Row,
  images: Row[],
  variants: Row[],
  category: { nameAr: string; slug: string } | undefined,
  exchangeRate: number,
  roundingMode: SarRoundingMode
): ProductDTO {
  const sortedImages = [...images].sort((a, b) => {
    const ap = Boolean(a.isPrimary);
    const bp = Boolean(b.isPrimary);
    if (ap !== bp) return ap ? -1 : 1;
    return Number(a.sortOrder) - Number(b.sortOrder);
  });

  const basePriceYer = Number(product.priceYer);
  const mappedVariants: ProductVariantDTO[] = [...variants]
    .sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder))
    .map((v) => {
      const priceYer = v.priceYer === null || v.priceYer === undefined ? null : Number(v.priceYer);
      const effectivePriceYer = priceYer ?? basePriceYer;
      const attrs =
        v.attributes && typeof v.attributes === 'object' && !Array.isArray(v.attributes)
          ? (v.attributes as Record<string, string>)
          : {};
      return {
        id: String(v.id),
        labelAr: String(v.labelAr),
        attributes: attrs,
        sku: (v.sku as string | null) ?? null,
        priceYer,
        effectivePriceYer,
        effectivePriceSar: convertYerToSar(effectivePriceYer, exchangeRate, roundingMode),
        stock: Number(v.stock),
        isActive: Boolean(v.isActive),
        sortOrder: Number(v.sortOrder),
      };
    });

  const hasVariants = Boolean(product.hasVariants);
  const activeVariants = mappedVariants.filter((v) => v.isActive);
  const totalAvailableStock = hasVariants
    ? activeVariants.reduce((sum, v) => sum + v.stock, 0)
    : Number(product.stock);

  const compareAt =
    product.compareAtPriceYer === null || product.compareAtPriceYer === undefined
      ? null
      : Number(product.compareAtPriceYer);

  return {
    id: String(product.id),
    categoryId: String(product.categoryId),
    categoryNameAr: category?.nameAr,
    categorySlug: category?.slug,
    nameAr: String(product.nameAr),
    slug: String(product.slug),
    sku: (product.sku as string | null) ?? null,
    shortDescriptionAr: String(product.shortDescriptionAr),
    descriptionAr: String(product.descriptionAr),
    priceYer: basePriceYer,
    priceSar: convertYerToSar(basePriceYer, exchangeRate, roundingMode),
    compareAtPriceYer: compareAt,
    compareAtPriceSar: compareAt ? convertYerToSar(compareAt, exchangeRate, roundingMode) : null,
    stock: Number(product.stock),
    totalAvailableStock,
    lowStockThreshold: Number(product.lowStockThreshold),
    hasVariants,
    isFeatured: Boolean(product.isFeatured),
    isActive: Boolean(product.isActive),
    primaryImageUrl: sortedImages[0] ? String(sortedImages[0].url) : null,
    images: sortedImages.map((img) => ({
      id: String(img.id),
      url: String(img.url),
      altAr: String(img.altAr),
      isPrimary: Boolean(img.isPrimary),
      sortOrder: Number(img.sortOrder),
    })),
    variants: mappedVariants,
    createdAt: toIso(product.createdAt as string | Date),
  };
}

export async function hydrateProducts(
  productRows: Row[],
  exchangeRate: number,
  roundingMode: SarRoundingMode,
  options: { activeVariantsOnly?: boolean; db?: DbClient } = {}
): Promise<ProductDTO[]> {
  if (productRows.length === 0) return [];
  const db = options.db ?? getSql();
  const productIds = productRows.map((p) => String(p.id));
  const categoryIds = Array.from(new Set(productRows.map((p) => String(p.categoryId))));

  const [imagesRows, variantsRows, categoryRows] = await Promise.all([
    db<Row[]>`
      SELECT * FROM "ProductImage"
      WHERE "productId" IN ${db(productIds)}
      ORDER BY "isPrimary" DESC, "sortOrder" ASC
    `,
    options.activeVariantsOnly
      ? db<Row[]>`
          SELECT * FROM "ProductVariant"
          WHERE "productId" IN ${db(productIds)} AND "isActive" = true
          ORDER BY "sortOrder" ASC
        `
      : db<Row[]>`
          SELECT * FROM "ProductVariant"
          WHERE "productId" IN ${db(productIds)}
          ORDER BY "sortOrder" ASC
        `,
    db<Row[]>`
      SELECT "id", "nameAr", "slug" FROM "Category"
      WHERE "id" IN ${db(categoryIds)}
    `,
  ]);

  const catMap = new Map(categoryRows.map((c) => [String(c.id), { nameAr: String(c.nameAr), slug: String(c.slug) }]));
  const imgsByProduct = new Map<string, Row[]>();
  const varsByProduct = new Map<string, Row[]>();

  for (const img of imagesRows) {
    const pid = String(img.productId);
    const list = imgsByProduct.get(pid) ?? [];
    list.push(img);
    imgsByProduct.set(pid, list);
  }
  for (const v of variantsRows) {
    const pid = String(v.productId);
    const list = varsByProduct.get(pid) ?? [];
    list.push(v);
    varsByProduct.set(pid, list);
  }

  return productRows.map((p) => {
    const pid = String(p.id);
    return mapProductRow(
      p,
      imgsByProduct.get(pid) ?? [],
      varsByProduct.get(pid) ?? [],
      catMap.get(String(p.categoryId)),
      exchangeRate,
      roundingMode
    );
  });
}

export async function mapOrderRow(
  order: Row,
  items: Row[],
  receipts: Row[],
  history: Row[],
  options: { includeSignedReceipts: boolean }
) {
  const sortedReceipts = [...receipts].sort((a, b) => {
    const ta = toDate(a.uploadedAt as string | Date)?.getTime() ?? 0;
    const tb = toDate(b.uploadedAt as string | Date)?.getTime() ?? 0;
    return tb - ta;
  });

  const mappedReceipts = await Promise.all(
    sortedReceipts.map(async (r) => ({
      id: String(r.id),
      status: r.status as ReceiptStatus,
      rejectionReason: String(r.rejectionReason),
      senderName: String(r.senderName),
      transferReference: String(r.transferReference),
      uploadedAt: toIso(r.uploadedAt as string | Date),
      reviewedAt: r.reviewedAt ? toIso(r.reviewedAt as string | Date) : null,
      signedUrl: options.includeSignedReceipts
        ? await getSignedReceiptUrl(
            String(r.publicId),
            String(r.format),
            String(r.storageProvider)
          )
        : null,
    }))
  );

  const sortedHistory = [...history].sort((a, b) => {
    const ta = toDate(a.createdAt as string | Date)?.getTime() ?? 0;
    const tb = toDate(b.createdAt as string | Date)?.getTime() ?? 0;
    return tb - ta;
  });

  return {
    id: String(order.id),
    orderNumber: String(order.orderNumber),
    status: order.status as OrderStatus,
    customerName: String(order.customerName),
    customerPhone: String(order.customerPhone),
    cityNameSnapshot: String(order.cityNameSnapshot),
    addressDetails: String(order.addressDetails),
    customerNotes: String(order.customerNotes),
    subtotalYer: Number(order.subtotalYer),
    shippingFeeYer: Number(order.shippingFeeYer),
    totalYer: Number(order.totalYer),
    exchangeRateSnapshot: Number(order.exchangeRateSnapshot),
    sarRoundingModeSnapshot: order.sarRoundingModeSnapshot as SarRoundingMode,
    subtotalSarSnapshot: Number(order.subtotalSarSnapshot),
    shippingFeeSarSnapshot: Number(order.shippingFeeSarSnapshot),
    totalSarSnapshot: Number(order.totalSarSnapshot),
    paymentMethodNameSnapshot: String(order.paymentMethodNameSnapshot),
    paymentAccountSnapshot: String(order.paymentAccountSnapshot),
    paymentCurrencySnapshot: order.paymentCurrencySnapshot as 'YER' | 'SAR',
    stockRestored: Boolean(order.stockRestored),
    adminNotes: options.includeSignedReceipts ? String(order.adminNotes) : undefined,
    createdAt: toIso(order.createdAt as string | Date),
    updatedAt: toIso(order.updatedAt as string | Date),
    items: items.map((item) => ({
      id: String(item.id),
      productId: (item.productId as string | null) ?? null,
      variantId: (item.variantId as string | null) ?? null,
      productNameAr: String(item.productNameAr),
      variantLabelAr: (item.variantLabelAr as string | null) ?? null,
      imageUrl: (item.imageUrl as string | null) ?? null,
      sku: (item.sku as string | null) ?? null,
      unitPriceYer: Number(item.unitPriceYer),
      unitPriceSar: Number(item.unitPriceSar),
      quantity: Number(item.quantity),
      lineTotalYer: Number(item.lineTotalYer),
      lineTotalSar: Number(item.lineTotalSar),
    })),
    receipts: mappedReceipts,
    statusHistory: sortedHistory.map((h) => ({
      id: String(h.id),
      fromStatus: (h.fromStatus as OrderStatus | null) ?? null,
      toStatus: h.toStatus as OrderStatus,
      note: String(h.note),
      createdAt: toIso(h.createdAt as string | Date),
    })),
  };
}

export async function hydrateOrders(
  orderRows: Row[],
  options: { includeSignedReceipts: boolean; db?: DbClient }
) {
  if (orderRows.length === 0) return [];
  const db = options.db ?? getSql();
  const orderIds = orderRows.map((o) => String(o.id));

  const [itemRows, receiptRows, historyRows] = await Promise.all([
    db<Row[]>`SELECT * FROM "OrderItem" WHERE "orderId" IN ${db(orderIds)}`,
    db<Row[]>`SELECT * FROM "PaymentReceipt" WHERE "orderId" IN ${db(orderIds)} ORDER BY "uploadedAt" DESC`,
    db<Row[]>`SELECT * FROM "OrderStatusHistory" WHERE "orderId" IN ${db(orderIds)} ORDER BY "createdAt" DESC`,
  ]);

  const itemsByOrder = new Map<string, Row[]>();
  const receiptsByOrder = new Map<string, Row[]>();
  const historyByOrder = new Map<string, Row[]>();

  for (const r of itemRows) {
    const oid = String(r.orderId);
    const list = itemsByOrder.get(oid) ?? [];
    list.push(r);
    itemsByOrder.set(oid, list);
  }
  for (const r of receiptRows) {
    const oid = String(r.orderId);
    const list = receiptsByOrder.get(oid) ?? [];
    list.push(r);
    receiptsByOrder.set(oid, list);
  }
  for (const r of historyRows) {
    const oid = String(r.orderId);
    const list = historyByOrder.get(oid) ?? [];
    list.push(r);
    historyByOrder.set(oid, list);
  }

  return Promise.all(
    orderRows.map((o) => {
      const oid = String(o.id);
      return mapOrderRow(
        o,
        itemsByOrder.get(oid) ?? [],
        receiptsByOrder.get(oid) ?? [],
        historyByOrder.get(oid) ?? [],
        { includeSignedReceipts: options.includeSignedReceipts }
      );
    })
  );
}
