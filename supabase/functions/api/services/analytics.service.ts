import {
  ORDER_STATUSES,
  normalizeDigits,
  normalizePhoneNumber,
  type AccountStatus,
  type OrderStatus,
  type VerificationMethod,
} from '../../_shared/index.ts';
import { getSql, toIso } from '../config/db.ts';
import type { Row } from '../lib/mappers.ts';

export const CONFIRMED_ORDER_STATUSES = [
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'DELIVERED',
] as const satisfies readonly OrderStatus[];

export type DashboardWindowDays = 7 | 30;
const CONFIRMED_STATUS_SET = new Set<string>(CONFIRMED_ORDER_STATUSES);

function roundCurrency2(value: number): number {
  return Number(value.toFixed(2));
}

function formatUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatUtcLabel(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}/${month}`;
}

function normalizeCustomerKey(phone: string): string {
  return normalizePhoneNumber(phone) ?? phone.trim();
}

export function normalizeDashboardDays(raw: unknown): DashboardWindowDays {
  return Number(raw) === 7 ? 7 : 30;
}

export interface AdminCustomerSummary {
  id: string | null;
  name: string;
  phone: string;
  isRegistered: boolean;
  status: AccountStatus | null;
  verificationMethod: VerificationMethod;
  verifiedAt: string | null;
  telegramLinked: boolean;
  telegramUsername: string | null;
  whatsappVerificationCode: string | null;
  ordersCount: number;
  totalSpentYer: number;
  totalSpentSar: number;
  lastOrderAt: string | null;
  createdAt: string | null;
}

async function buildCustomerDirectoryInternal() {
  const sql = getSql();
  const [registeredUsers, orders] = await Promise.all([
    sql<Row[]>`
      SELECT "id", "name", "phone", "status", "verificationMethod", "verifiedAt",
             "telegramUserId", "telegramUsername", "whatsappVerificationCode", "createdAt"
      FROM "User"
      WHERE "role" = 'CUSTOMER'
      ORDER BY "createdAt" DESC
    `,
    sql<Row[]>`
      SELECT "userId", "customerName", "customerPhone", "status",
             "totalYer", "totalSarSnapshot", "createdAt"
      FROM "Order"
      ORDER BY "createdAt" DESC
    `,
  ]);

  const byPhone = new Map<string, AdminCustomerSummary>();
  const phoneByUserId = new Map<string, string>();
  const nonCancelledCountByKey = new Map<string, number>();
  let pendingUsersCount = 0;

  for (const user of registeredUsers) {
    const phoneKey = normalizeCustomerKey(String(user.phone));
    phoneByUserId.set(String(user.id), phoneKey);
    if (user.status === 'PENDING_APPROVAL') pendingUsersCount += 1;
    byPhone.set(phoneKey, {
      id: String(user.id),
      name: String(user.name),
      phone: phoneKey,
      isRegistered: true,
      status: user.status as AccountStatus,
      verificationMethod: user.verificationMethod as VerificationMethod,
      verifiedAt: user.verifiedAt ? toIso(user.verifiedAt as string | Date) : null,
      telegramLinked: Boolean(user.telegramUserId),
      telegramUsername: (user.telegramUsername as string | null) ?? null,
      whatsappVerificationCode: (user.whatsappVerificationCode as string | null) ?? null,
      ordersCount: 0,
      totalSpentYer: 0,
      totalSpentSar: 0,
      lastOrderAt: null,
      createdAt: toIso(user.createdAt as string | Date),
    });
  }

  for (const order of orders) {
    const orderPhoneKey = normalizeCustomerKey(String(order.customerPhone));
    const userId = order.userId as string | null;
    const key = (userId && phoneByUserId.get(userId)) || orderPhoneKey;

    let entry = byPhone.get(key);
    if (!entry) {
      entry = {
        id: null,
        name: String(order.customerName),
        phone: orderPhoneKey,
        isRegistered: false,
        status: null,
        verificationMethod: 'NONE',
        verifiedAt: null,
        telegramLinked: false,
        telegramUsername: null,
        whatsappVerificationCode: null,
        ordersCount: 0,
        totalSpentYer: 0,
        totalSpentSar: 0,
        lastOrderAt: null,
        createdAt: null,
      };
      byPhone.set(key, entry);
    }

    if (!entry.lastOrderAt) {
      entry.lastOrderAt = toIso(order.createdAt as string | Date);
    }
    if (order.status !== 'CANCELLED') {
      entry.ordersCount += 1;
      nonCancelledCountByKey.set(key, (nonCancelledCountByKey.get(key) ?? 0) + 1);
    }
    if (CONFIRMED_STATUS_SET.has(String(order.status))) {
      entry.totalSpentYer += Number(order.totalYer);
      entry.totalSpentSar = roundCurrency2(entry.totalSpentSar + Number(order.totalSarSnapshot));
    }
  }

  const customers = [...byPhone.values()].sort((a, b) => {
    if (a.status === 'PENDING_APPROVAL' && b.status !== 'PENDING_APPROVAL') return -1;
    if (b.status === 'PENDING_APPROVAL' && a.status !== 'PENDING_APPROVAL') return 1;
    if (b.totalSpentYer !== a.totalSpentYer) return b.totalSpentYer - a.totalSpentYer;
    if (b.ordersCount !== a.ordersCount) return b.ordersCount - a.ordersCount;
    return (b.lastOrderAt ?? b.createdAt ?? '').localeCompare(a.lastOrderAt ?? a.createdAt ?? '');
  });

  let registeredCustomersCount = 0;
  let guestBuyersCount = 0;
  for (const c of customers) {
    if (c.isRegistered) registeredCustomersCount += 1;
    else guestBuyersCount += 1;
  }

  let repeatCustomersCount = 0;
  for (const count of nonCancelledCountByKey.values()) {
    if (count >= 2) repeatCustomersCount += 1;
  }

  return {
    customers,
    registeredCustomersCount,
    guestBuyersCount,
    pendingUsersCount,
    repeatCustomersCount,
  };
}

export async function getAdminCustomers(search = ''): Promise<AdminCustomerSummary[]> {
  const { customers } = await buildCustomerDirectoryInternal();
  const trimmed = search.trim();
  if (!trimmed) return customers;

  const queryLower = trimmed.toLowerCase();
  const queryDigits = normalizeDigits(trimmed).replace(/[\s\-().+]/g, '');

  return customers.filter((customer) => {
    if (customer.name.toLowerCase().includes(queryLower)) return true;
    if (customer.phone.toLowerCase().includes(queryLower)) return true;
    if (customer.whatsappVerificationCode?.toLowerCase().includes(queryLower)) return true;
    if (customer.telegramUsername?.toLowerCase().includes(queryLower)) return true;
    if (queryDigits.length > 0) {
      const phoneDigits = normalizeDigits(customer.phone).replace(/[\s\-().+]/g, '');
      if (phoneDigits.includes(queryDigits)) return true;
    }
    return false;
  });
}

export async function getAdminDashboardAnalytics(
  days: DashboardWindowDays,
  confirmedSummary: { count: number; revenueYer: number; revenueSar: number }
) {
  const sql = getSql();
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const windowStart = new Date(todayUtc);
  windowStart.setUTCDate(todayUtc.getUTCDate() - (days - 1));

  const seriesMap = new Map<
    string,
    { date: string; label: string; revenueYer: number; revenueSar: number; ordersCount: number }
  >();
  for (let i = 0; i < days; i += 1) {
    const dayDate = new Date(windowStart);
    dayDate.setUTCDate(windowStart.getUTCDate() + i);
    const key = formatUtcDateKey(dayDate);
    seriesMap.set(key, {
      date: key,
      label: formatUtcLabel(dayDate),
      revenueYer: 0,
      revenueSar: 0,
      ordersCount: 0,
    });
  }

  const [customerDirectory, statusGroups, catCountRows, bannerCountRows, windowOrders, confirmedItems] =
    await Promise.all([
      buildCustomerDirectoryInternal(),
      sql<Array<{ status: string; count: string }>>`
        SELECT "status", COUNT(*)::text AS count FROM "Order" GROUP BY "status"
      `,
      sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Category"`,
      sql<Array<{ count: string }>>`SELECT COUNT(*)::text AS count FROM "Banner" WHERE "isActive" = true`,
      sql<Row[]>`
        SELECT "createdAt", "status", "totalYer", "totalSarSnapshot"
        FROM "Order"
        WHERE "createdAt" >= ${windowStart.toISOString()}
      `,
      sql<Row[]>`
        SELECT
          oi."productId",
          oi."productNameAr",
          oi."imageUrl",
          oi."quantity",
          oi."lineTotalYer",
          oi."lineTotalSar",
          c."id" AS "categoryId",
          c."nameAr" AS "categoryNameAr",
          (
            SELECT pi."url" FROM "ProductImage" pi
            WHERE pi."productId" = oi."productId"
            ORDER BY pi."isPrimary" DESC, pi."sortOrder" ASC
            LIMIT 1
          ) AS "currentProductImage"
        FROM "OrderItem" oi
        INNER JOIN "Order" o ON o."id" = oi."orderId"
        LEFT JOIN "Product" p ON p."id" = oi."productId"
        LEFT JOIN "Category" c ON c."id" = p."categoryId"
        WHERE o."status"::text IN ${sql([...CONFIRMED_ORDER_STATUSES])}
      `,
    ]);

  const statusCountMap = new Map<string, number>();
  for (const g of statusGroups) statusCountMap.set(g.status, Number(g.count));

  const ordersByStatus = ORDER_STATUSES.map((status) => ({
    status,
    count: statusCountMap.get(status) ?? 0,
  }));
  const cancelledOrdersCount = statusCountMap.get('CANCELLED') ?? 0;

  for (const order of windowOrders) {
    if (order.status === 'CANCELLED') continue;
    const iso = toIso(order.createdAt as string | Date);
    const key = iso.slice(0, 10);
    const bucket = seriesMap.get(key);
    if (!bucket) continue;
    bucket.ordersCount += 1;
    if (CONFIRMED_STATUS_SET.has(String(order.status))) {
      bucket.revenueYer += Number(order.totalYer);
      bucket.revenueSar = roundCurrency2(bucket.revenueSar + Number(order.totalSarSnapshot));
    }
  }

  const categoryTotals = new Map<
    string,
    { categoryId: string; nameAr: string; revenueYer: number; revenueSar: number; unitsSold: number }
  >();
  const productTotals = new Map<
    string,
    { productId: string | null; nameAr: string; imageUrl: string | null; unitsSold: number; revenueYer: number }
  >();

  for (const item of confirmedItems) {
    const categoryId = (item.categoryId as string | null) ?? 'uncategorized';
    const categoryNameAr = (item.categoryNameAr as string | null) ?? 'منتجات أخرى';
    const existingCat = categoryTotals.get(categoryId) ?? {
      categoryId,
      nameAr: categoryNameAr,
      revenueYer: 0,
      revenueSar: 0,
      unitsSold: 0,
    };
    existingCat.revenueYer += Number(item.lineTotalYer);
    existingCat.revenueSar = roundCurrency2(existingCat.revenueSar + Number(item.lineTotalSar));
    existingCat.unitsSold += Number(item.quantity);
    categoryTotals.set(categoryId, existingCat);

    const productId = (item.productId as string | null) ?? null;
    const productKey = productId ?? `name:${String(item.productNameAr)}`;
    const resolvedImage =
      (item.currentProductImage as string | null) ?? (item.imageUrl as string | null) ?? null;

    const existingProd = productTotals.get(productKey) ?? {
      productId,
      nameAr: String(item.productNameAr),
      imageUrl: resolvedImage,
      unitsSold: 0,
      revenueYer: 0,
    };
    if (!existingProd.imageUrl && resolvedImage) existingProd.imageUrl = resolvedImage;
    existingProd.unitsSold += Number(item.quantity);
    existingProd.revenueYer += Number(item.lineTotalYer);
    productTotals.set(productKey, existingProd);
  }

  const revenueByCategory = [...categoryTotals.values()].sort((a, b) =>
    b.revenueYer !== a.revenueYer ? b.revenueYer - a.revenueYer : b.unitsSold - a.unitsSold
  );
  const topProducts = [...productTotals.values()]
    .sort((a, b) =>
      b.revenueYer !== a.revenueYer ? b.revenueYer - a.revenueYer : b.unitsSold - a.unitsSold
    )
    .slice(0, 6);

  const averageOrderValueYer =
    confirmedSummary.count > 0 ? Math.round(confirmedSummary.revenueYer / confirmedSummary.count) : 0;
  const averageOrderValueSar =
    confirmedSummary.count > 0 ? roundCurrency2(confirmedSummary.revenueSar / confirmedSummary.count) : 0;

  return {
    windowDays: days,
    stats: {
      customersCount: customerDirectory.customers.length,
      registeredCustomersCount: customerDirectory.registeredCustomersCount,
      guestBuyersCount: customerDirectory.guestBuyersCount,
      pendingUsersCount: customerDirectory.pendingUsersCount,
      repeatCustomersCount: customerDirectory.repeatCustomersCount,
      averageOrderValueYer,
      averageOrderValueSar,
      cancelledOrdersCount,
      categoriesCount: Number(catCountRows[0]?.count ?? 0),
      activeBannersCount: Number(bannerCountRows[0]?.count ?? 0),
    },
    salesSeries: [...seriesMap.values()],
    ordersByStatus,
    revenueByCategory,
    topProducts,
  };
}
