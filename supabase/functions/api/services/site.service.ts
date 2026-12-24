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
      href: '/admin/settings?tab=identity',
      hintAr: settings.logoUrl
        ? 'تم ضبط الاسم والشعار والوصف.'
        : 'أضف شعار المتجر (Logo) ووصف SEO من تبويب الهوية.',
    },
    {
      key: 'contact',
      labelAr: 'إضافة بيانات التواصل والعنوان',
      done: hasContact,
      href: '/admin/settings?tab=identity',
      hintAr: hasContact
        ? 'بيانات التواصل مهيأة وتظهر في الفوتر.'
        : 'أدخل رقم الهاتف أو البريد أو العنوان ليظهر للعملاء.',
    },
    {
      key: 'currency',
      labelAr: 'ضبط سعر الصرف (يمني ← سعودي)',
      done: exchangeRate > 0,
      href: '/admin/settings?tab=currency',
      hintAr: `السعر الحالي: 1 ر.س = ${exchangeRate} ر.ي`,
    },
    {
      key: 'shipping',
      labelAr: 'إضافة مناطق ورسوم الشحن',
      done: activeZonesCount > 0,
      href: '/admin/settings?tab=shipping',
      hintAr:
        activeZonesCount > 0
          ? `${activeZonesCount} مناطق شحن نشطة.`
          : 'أضف مدينة أو منطقة شحن واحدة على الأقل لتفعيل الطلبات.',
    },
    {
      key: 'payments',
      labelAr: 'إضافة حسابات الدفع والمحافظ',
      done: activePaymentsCount > 0,
      href: '/admin/settings?tab=payments',
      hintAr:
        activePaymentsCount > 0
          ? `${activePaymentsCount} حسابات دفع نشطة.`
          : 'أضف حساباً بنكياً أو محفظة لاستلام التحويلات.',
    },
    {
      key: 'banners',
      labelAr: 'إضافة بانر ترويجي رئيسي',
      done: activeBannersCount > 0,
      href: '/admin/banners',
      hintAr:
        activeBannersCount > 0
          ? `${activeBannersCount} بانرات نشطة.`
          : 'أضف بانراً لإبراز العروض في الصفحة الرئيسية.',
    },
    {
      key: 'products',
      labelAr: 'إضافة منتجات نشطة للمتجر',
      done: activeProductsCount > 0,
      href: '/admin/products',
      hintAr:
        activeProductsCount > 0
          ? `${activeProductsCount} منتجات متوفرة في المتجر.`
          : 'أضف منتجك الأول للبدء بالبيع.',
    },
  ];
}
