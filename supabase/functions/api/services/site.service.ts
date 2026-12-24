import type { SetupChecklistItem } from '../../_shared/index.ts';
import { getSql, type DbClient } from '../config/db.ts';
import type { Row } from '../lib/mappers.ts';

export async function getOrCreateSiteSettings(db: DbClient = getSql()): Promise<Row> {
  const rows = await db<Row[]>`
    INSERT INTO "SiteSettings" ("id", "updatedAt")
    VALUES (1, NOW() AT TIME ZONE 'UTC')
    ON CONFLICT ("id") DO UPDATE SET "id" = 1
    RETURNING *
  `;
  return rows[0];
}

export async function computeSetupChecklist(settings: Row): Promise<SetupChecklistItem[]> {
  const sql = getSql();
  const [zones, payments, banners, products] = await Promise.all([
    sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "ShippingZone" WHERE "isActive" = true`,
    sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "PaymentAccount" WHERE "isActive" = true`,
    sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "Banner" WHERE "isActive" = true`,
    sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "Product" WHERE "isActive" = true`,
  ]);

  const activeZonesCount = Number(zones[0]?.count ?? 0);
  const activePaymentsCount = Number(payments[0]?.count ?? 0);
  const activeBannersCount = Number(banners[0]?.count ?? 0);
  const activeProductsCount = Number(products[0]?.count ?? 0);

  const hasIdentity =
    String(settings.storeNameAr ?? '').trim().length > 0 &&
    String(settings.storeNameEn ?? '').trim().length > 0 &&
    String(settings.taglineAr ?? '').trim().length > 0;

  const hasContact =
    String(settings.contactPhone ?? '').trim().length > 0 ||
    String(settings.contactEmail ?? '').trim().length > 0 ||
    String(settings.contactWhatsappDisplay ?? '').trim().length > 0;

  const exchangeRate = Number(settings.exchangeRateYerPerSar ?? 0);

  return [
    {
      key: 'identity',
      labelAr: 'تهيئة الهوية والشعار والوصف',
      done: hasIdentity && Boolean(settings.logoUrl),
      href: 'settings?tab=identity',
      hintAr: '',
    },
    {
      key: 'contact',
      labelAr: 'بيانات التواصل',
      done: hasContact,
      href: 'settings?tab=identity',
      hintAr: '',
    },
    {
      key: 'currency',
      labelAr: 'سعر الصرف',
      done: exchangeRate > 0,
      href: 'settings?tab=currency',
      hintAr: `1 ر.س = ${exchangeRate} ر.ي`,
    },
    {
      key: 'shipping',
      labelAr: 'مناطق الشحن',
      done: activeZonesCount > 0,
      href: 'settings?tab=shipping',
      hintAr: activeZonesCount > 0 ? `${activeZonesCount}` : '0',
    },
    {
      key: 'payments',
      labelAr: 'حسابات الدفع',
      done: activePaymentsCount > 0,
      href: 'settings?tab=payments',
      hintAr: activePaymentsCount > 0 ? `${activePaymentsCount}` : '0',
    },
    {
      key: 'banners',
      labelAr: 'البانرات',
      done: activeBannersCount > 0,
      href: 'banners',
      hintAr: activeBannersCount > 0 ? `${activeBannersCount}` : '0',
    },
    {
      key: 'products',
      labelAr: 'المنتجات',
      done: activeProductsCount > 0,
      href: 'products',
      hintAr: activeProductsCount > 0 ? `${activeProductsCount}` : '0',
    },
  ];
}
