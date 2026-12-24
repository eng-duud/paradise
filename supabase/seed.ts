import crypto from 'node:crypto';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';
import { normalizePhoneNumber } from './functions/_shared/phone.ts';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL?.trim();
if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL is required to run seed (use your Supabase direct Postgres connection string).');
  process.exit(1);
}

const ADMIN_SEED_NAME = process.env.ADMIN_SEED_NAME?.trim() || 'مدير متجر بارادايس';
const ADMIN_SEED_PHONE = process.env.ADMIN_SEED_PHONE?.trim() || '+967770000000';
const ADMIN_SEED_PASSWORD = process.env.ADMIN_SEED_PASSWORD || 'ChangeMe123!';

const sql = postgres(DATABASE_URL, {
  max: 1,
  prepare: false,
  ssl: DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1') ? false : 'require',
});

function newId(): string {
  return crypto.randomUUID();
}

async function main() {
  console.log('🌱 Seeding Paradise (بارادايس) Supabase database...');

  // 1. Site Settings (singleton row id = 1)
  const socialLinks = {
    instagram: 'https://instagram.com',
    tiktok: 'https://tiktok.com',
    x: 'https://x.com',
  };

  await sql`
    INSERT INTO "SiteSettings" (
      "id", "storeNameAr", "storeNameEn", "taglineAr", "descriptionAr",
      "announcementEnabled", "announcementText", "announcementLink",
      "contactPhone", "contactWhatsappDisplay", "contactEmail",
      "addressAr", "workingHoursAr", "socialLinks", "footerAboutAr",
      "copyrightText", "shippingPolicyAr", "returnPolicyAr",
      "exchangeRateYerPerSar", "sarRoundingMode", "showSarEquivalent",
      "primaryCurrencyLabel", "secondaryCurrencyLabel", "freeShippingThresholdYer",
      "seoTitle", "seoDescription", "heroBadgeAr", "heroTitleAr",
      "heroSubtitleAr", "heroCtaTextAr", "heroCtaLink", "updatedAt"
    ) VALUES (
      1,
      'بارادايس',
      'Paradise',
      'أناقة يومية هادئة بتفاصيل منتقاة',
      'متجر بارادايس الإلكتروني — تشكيلة متكاملة من الأزياء والإكسسوارات والإلكترونيات والعطور ومستلزمات المنزل بتسعير واضح بالريال اليمني والسعودي.',
      true,
      'شحن مجاني للطلبات فوق 50,000 ر.ي — مراجعة سريعة لإيصالات التحويل',
      '/products',
      '+967 770 000 000',
      '+967 770 000 000',
      'hello@paradise-store.example',
      'صنعاء، شارع حدة — الجمهورية اليمنية',
      'يومياً من 9 صباحاً حتى 10 مساءً',
      ${sql.json(socialLinks)},
      'نختار لك في بارادايس قطعاً عصرية تجمع بين الجمال والوظيفة، مع تجربة تسوق سلسة وتسعير شفاف باليمني وما يعادله بالسعودي.',
      '© بارادايس (Paradise) — جميع الحقوق محفوظة',
      'يتم تجهيز الطلبات خلال 24 ساعة بعد تأكيد إيصال التحويل البنكي أو المحفظة. تختلف مدة التوصيل حسب المدينة المختارة.',
      'يمكن الاستبدال أو الاسترجاع خلال 7 أيام من تاريخ الاستلام بشرط بقاء المنتج بحالته الأصلية وتغليفه.',
      140,
      'CEIL_INT',
      true,
      'ر.ي',
      'ر.س',
      50000,
      'بارادايس | Paradise — متجر إلكتروني عصري',
      'تسوق الأزياء والإلكترونيات والعطور ومستلزمات المنزل من بارادايس بأسعار واضحة بالريال اليمني والسعودي.',
      'تشكيلة الموسم المختارة',
      'مساحة هادئة لاقتناء كل ما يلهم يومك',
      'أزياء، إلكترونيات، عطور، وتفاصيل منزلية منتقاة بعناية — بأسعار واضحة بالريال اليمني وما يعادلها بالسعودي فوراً.',
      'استكشف المتجر',
      '/products',
      NOW() AT TIME ZONE 'UTC'
    )
    ON CONFLICT ("id") DO NOTHING
  `;

  // 2. Initial Admin user from env
  const adminPhone = normalizePhoneNumber(ADMIN_SEED_PHONE) ?? '+967770000000';
  const adminPasswordHash = await bcrypt.hash(ADMIN_SEED_PASSWORD, 10);

  await sql`
    INSERT INTO "User" (
      "id", "name", "phone", "passwordHash", "role", "status",
      "verificationMethod", "verifiedAt", "createdAt", "updatedAt"
    ) VALUES (
      ${newId()}, ${ADMIN_SEED_NAME}, ${adminPhone}, ${adminPasswordHash},
      'ADMIN', 'ACTIVE', 'ADMIN', NOW() AT TIME ZONE 'UTC',
      NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
    )
    ON CONFLICT ("phone") DO UPDATE SET
      "role" = 'ADMIN',
      "status" = 'ACTIVE',
      "verificationMethod" = 'ADMIN',
      "updatedAt" = NOW() AT TIME ZONE 'UTC'
  `;

  // 3. Shipping Zones
  const zones = [
    { nameAr: 'صنعاء (داخل المدينة)', feeYer: 1500, estimatedDaysAr: 'نفس اليوم أو خلال 24 ساعة', sortOrder: 1 },
    { nameAr: 'عدن', feeYer: 2500, estimatedDaysAr: '2 - 4 أيام عمل', sortOrder: 2 },
    { nameAr: 'تعز', feeYer: 2000, estimatedDaysAr: '1 - 3 أيام عمل', sortOrder: 3 },
    { nameAr: 'حضرموت (المكلا / سيئون)', feeYer: 3000, estimatedDaysAr: '3 - 5 أيام عمل', sortOrder: 4 },
    { nameAr: 'إب والحديدة وذمار', feeYer: 2000, estimatedDaysAr: '1 - 3 أيام عمل', sortOrder: 5 },
  ];
  for (const z of zones) {
    await sql`
      INSERT INTO "ShippingZone" ("id", "nameAr", "feeYer", "estimatedDaysAr", "isActive", "sortOrder", "createdAt", "updatedAt")
      VALUES (${newId()}, ${z.nameAr}, ${z.feeYer}, ${z.estimatedDaysAr}, true, ${z.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
      ON CONFLICT ("nameAr") DO NOTHING
    `;
  }

  // 4. Payment Accounts
  const [{ count: paymentsCount }] = await sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "PaymentAccount"`;
  if (Number(paymentsCount) === 0) {
    const accounts = [
      {
        nameAr: 'بنك الكريمي (حساب ريال يمني)',
        type: 'BANK',
        accountHolder: 'متجر بارادايس للتجارة',
        accountNumber: '3012456789',
        currency: 'YER',
        instructionsAr: 'يرجى تحويل إجمالي الطلب بالريال اليمني ورفع صورة إيصال واضحة تظهر رقم العملية والتاريخ.',
        sortOrder: 1,
      },
      {
        nameAr: 'محفظة جوالي / ون كاش (تجريبي)',
        type: 'WALLET',
        accountHolder: 'بارادايس',
        accountNumber: '770000000',
        currency: 'YER',
        instructionsAr: 'يمكنك التحويل عبر المحفظة وإدخال اسم المرسل أو رقم العملية لتسريع المراجعة.',
        sortOrder: 2,
      },
      {
        nameAr: 'بنك الكريمي (حساب ريال سعودي)',
        type: 'BANK',
        accountHolder: 'متجر بارادايس للتجارة',
        accountNumber: '3098765432',
        currency: 'SAR',
        instructionsAr: 'لمن يفضل التحويل بالريال السعودي حسب المبلغ المعروض بجانب إجمالي الطلب.',
        sortOrder: 3,
      },
    ];
    for (const a of accounts) {
      await sql`
        INSERT INTO "PaymentAccount" ("id", "nameAr", "type", "accountHolder", "accountNumber", "currency", "instructionsAr", "isActive", "sortOrder", "createdAt", "updatedAt")
        VALUES (${newId()}, ${a.nameAr}, ${a.type}, ${a.accountHolder}, ${a.accountNumber}, ${a.currency}, ${a.instructionsAr}, true, ${a.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
      `;
    }
  }

  // 5. Banners
  const [{ count: bannersCount }] = await sql<[{ count: string }]>`SELECT COUNT(*)::text AS count FROM "Banner"`;
  if (Number(bannersCount) === 0) {
    const banners = [
      {
        titleAr: 'تفاصيل تصنع فرقاً في كل مساحة',
        subtitleAr: 'تشكيلة بارادايس الجديدة من الإكسسوارات والعطور ومستلزمات المنزل الفاخرة.',
        badgeAr: 'إصدار حصري',
        ctaTextAr: 'تصفح المجموعة',
        ctaLink: '/products',
        imageUrl: '/seed/banner-main.jpg',
        sortOrder: 1,
      },
      {
        titleAr: 'تناغم التقنية والديكور الهادئ',
        subtitleAr: 'سماعات لاسلكية، إضاءة طاولة عصرية، ومزهريات سيراميك منتقاة.',
        badgeAr: 'عروض مختارة',
        ctaTextAr: 'اكتشف المنزل والتقنية',
        ctaLink: '/products?category=electronics',
        imageUrl: '/seed/banner-offers.jpg',
        sortOrder: 2,
      },
    ];
    for (const b of banners) {
      await sql`
        INSERT INTO "Banner" ("id", "titleAr", "subtitleAr", "badgeAr", "ctaTextAr", "ctaLink", "imageUrl", "isActive", "sortOrder", "createdAt", "updatedAt")
        VALUES (${newId()}, ${b.titleAr}, ${b.subtitleAr}, ${b.badgeAr}, ${b.ctaTextAr}, ${b.ctaLink}, ${b.imageUrl}, true, ${b.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
      `;
    }
  }

  // 6. Categories
  const categoryDefs = [
    { nameAr: 'إلكترونيات وصوتيات', slug: 'electronics', descriptionAr: 'أجهزة وتقنيات يومية بتصميم أنيق وأداء متقن.', imageUrl: '/seed/headphones.jpg', sortOrder: 1 },
    { nameAr: 'أزياء وإكسسوارات', slug: 'fashion', descriptionAr: 'ملابس كتان، حقائب جلدية، ساعات ونظارات عصرية.', imageUrl: '/seed/bag.jpg', sortOrder: 2 },
    { nameAr: 'عطور وعناية', slug: 'perfumes', descriptionAr: 'عطور فاخرة بروائح دافئة وثابتة تدوم طوال اليوم.', imageUrl: '/seed/perfume.jpg', sortOrder: 3 },
    { nameAr: 'المنزل والديكور', slug: 'home', descriptionAr: 'إضاءة دافئة ومزهريات وأكواب سيراميك لبيئة هادئة.', imageUrl: '/seed/vase.jpg', sortOrder: 4 },
  ];

  const categories = new Map<string, string>();
  for (const cat of categoryDefs) {
    const existing = await sql<[{ id: string }]>`SELECT "id" FROM "Category" WHERE "slug" = ${cat.slug}`;
    if (existing.length > 0) {
      categories.set(cat.slug, existing[0].id);
    } else {
      const id = newId();
      await sql`
        INSERT INTO "Category" ("id", "nameAr", "slug", "descriptionAr", "imageUrl", "isActive", "sortOrder", "createdAt", "updatedAt")
        VALUES (${id}, ${cat.nameAr}, ${cat.slug}, ${cat.descriptionAr}, ${cat.imageUrl}, true, ${cat.sortOrder}, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC')
      `;
      categories.set(cat.slug, id);
    }
  }

  // 7. 9 cohesive products with 3 gallery images each
  const productDefs = [
    {
      categorySlug: 'electronics',
      nameAr: 'سماعة بارادايس اللاسلكية برو',
      slug: 'paradise-wireless-headphones',
      sku: 'PRD-HP-01',
      shortDescriptionAr: 'إلغاء ضوضاء نشط بلمسة ألمنيوم رملي ووسائد جلدية مريحة.',
      descriptionAr: 'استمتع بصوت نقي وهادئ مع سماعة بارادايس اللاسلكية المصممة بخامات معدنية مصقولة باللون الرملي وبطارية تدوم حتى 40 ساعة متواصلة.',
      priceYer: 28000,
      compareAtPriceYer: 32000,
      stock: 0,
      hasVariants: true,
      isFeatured: true,
      galleryUrls: ['/seed/headphones.jpg', '/seed/banner-offers.jpg', '/seed/lamp.jpg'],
      variants: [
        { labelAr: 'زيتوني / رملي', attributes: { اللون: 'زيتوني / رملي' }, sku: 'PRD-HP-01-OLV', priceYer: null, stock: 8 },
        { labelAr: 'رملي كامل', attributes: { اللون: 'رملي كامل' }, sku: 'PRD-HP-01-SND', priceYer: 29500, stock: 5 },
      ],
    },
    {
      categorySlug: 'perfumes',
      nameAr: 'عطر عنبر بارادايس أو دو بارفيوم',
      slug: 'amber-paradise-edp',
      sku: 'PRD-PF-01',
      shortDescriptionAr: 'مزيج دافئ من العنبر والأرز مع غطاء حجري زيتوني فاخر.',
      descriptionAr: 'عطر فريد يجمع بين دفء العنبر الذهبي ولمسات خشب الأرز الهادئة. يأتي في زجاجة كريستالية ثقيلة تعكس هوية بارادايس العصرية.',
      priceYer: 19600,
      compareAtPriceYer: null,
      stock: 0,
      hasVariants: true,
      isFeatured: true,
      galleryUrls: ['/seed/perfume.jpg', '/seed/banner-main.jpg', '/seed/vase.jpg'],
      variants: [
        { labelAr: '50 مل', attributes: { الحجم: '50 مل' }, sku: 'PRD-PF-01-50', priceYer: 19600, stock: 12 },
        { labelAr: '100 مل', attributes: { الحجم: '100 مل' }, sku: 'PRD-PF-01-100', priceYer: 31500, stock: 6 },
      ],
    },
    {
      categorySlug: 'fashion',
      nameAr: 'حقيبة كروس جلد طبيعي — زيتوني',
      slug: 'olive-leather-crossbody-bag',
      sku: 'PRD-BG-01',
      shortDescriptionAr: 'تصميم منظم بقفل معدني ذهبي مطفي ومساحة عملية يومية.',
      descriptionAr: 'حقيبة أنيقة مصنوعة من الجلد المحبب الفاخر بلون زيتوني عميق مع مشبك ذهبي هادئ، مناسبة للإطلالات اليومية والمسائية.',
      priceYer: 22400,
      compareAtPriceYer: 26000,
      stock: 9,
      hasVariants: false,
      isFeatured: true,
      galleryUrls: ['/seed/bag.jpg', '/seed/banner-main.jpg', '/seed/sunglasses.jpg'],
      variants: [],
    },
    {
      categorySlug: 'fashion',
      nameAr: 'ساعة مينيمال بحزام جلدي زيتوني',
      slug: 'minimal-sand-olive-watch',
      sku: 'PRD-WT-01',
      shortDescriptionAr: 'هيكل تيتانيوم مصقول وعقرب ثوانٍ ذهبي مميز.',
      descriptionAr: 'ساعة كلاسيكية عصرية بقرص كريمي نظيف وهيكل مقاوم للخدش، تضيف لمسة راقية وهادئة لكل إطلالة.',
      priceYer: 25200,
      compareAtPriceYer: null,
      stock: 7,
      hasVariants: false,
      isFeatured: true,
      galleryUrls: ['/seed/watch.jpg', '/seed/banner-main.jpg', '/seed/bag.jpg'],
      variants: [],
    },
    {
      categorySlug: 'home',
      nameAr: 'مصباح طاولة لاسلكي بإضاءة دافئة',
      slug: 'cordless-champagne-table-lamp',
      sku: 'PRD-LM-01',
      shortDescriptionAr: 'معدن شامبين مصقول مع قاعدة زيتونية وبطارية قابلة للشحن.',
      descriptionAr: 'مصباح طاولة لاسلكي بثلاث درجات إضاءة دافئة، يضفي أجواءً فندقية هادئة في غرفة المعيشة أو المكتب أو طاولة السرير.',
      priceYer: 16800,
      compareAtPriceYer: 19500,
      stock: 11,
      hasVariants: false,
      isFeatured: true,
      galleryUrls: ['/seed/lamp.jpg', '/seed/banner-offers.jpg', '/seed/coffee.jpg'],
      variants: [],
    },
    {
      categorySlug: 'home',
      nameAr: 'مزهرية سيراميك مضلّعة',
      slug: 'ribbed-ceramic-vase',
      sku: 'PRD-VS-01',
      shortDescriptionAr: 'تشطيب رملي مطفي بتدرج زيتوني ناعم عند القاعدة.',
      descriptionAr: 'قطعة ديكور منحوتة تضيف عمقاً وأناقة طبيعية لطاولات القهوة والرفوف، مناسبة للأغصان المجففة والزهور الطبيعية.',
      priceYer: 9800,
      compareAtPriceYer: null,
      stock: 15,
      hasVariants: false,
      isFeatured: true,
      galleryUrls: ['/seed/vase.jpg', '/seed/banner-offers.jpg', '/seed/lamp.jpg'],
      variants: [],
    },
    {
      categorySlug: 'fashion',
      nameAr: 'قميص كتان فاخر بقصة مريحة',
      slug: 'olive-linen-overshirt',
      sku: 'PRD-SH-01',
      shortDescriptionAr: 'قماش كتان طبيعي بارد بأزرار رملية مصقولة.',
      descriptionAr: 'قميص كتان يومي عالي التهوية يناسب الأجواء الدافئة، متوفر بعدة مقاسات لتناسب إطلالتك اليومية.',
      priceYer: 14000,
      compareAtPriceYer: null,
      stock: 0,
      hasVariants: true,
      isFeatured: false,
      galleryUrls: ['/seed/shirt.jpg', '/seed/banner-main.jpg', '/seed/watch.jpg'],
      variants: [
        { labelAr: 'مقاس M', attributes: { المقاس: 'M' }, sku: 'PRD-SH-01-M', priceYer: null, stock: 6 },
        { labelAr: 'مقاس L', attributes: { المقاس: 'L' }, sku: 'PRD-SH-01-L', priceYer: null, stock: 10 },
        { labelAr: 'مقاس XL', attributes: { المقاس: 'XL' }, sku: 'PRD-SH-01-XL', priceYer: null, stock: 4 },
      ],
    },
    {
      categorySlug: 'fashion',
      nameAr: 'نظارة شمسية هندسية بعدسات عسلية',
      slug: 'geometric-olive-sunglasses',
      sku: 'PRD-SG-01',
      shortDescriptionAr: 'إطار أسيتات زيتوني مطفي مع مفصلات ذهبية وحماية UV400.',
      descriptionAr: 'نظارة شمسية بتصميم هندسي عصري تمنحك راحة وحماية كاملة من الأشعة فوق البنفسجية بأسلوب أنيق ومختلف.',
      priceYer: 11900,
      compareAtPriceYer: 14000,
      stock: 3,
      hasVariants: false,
      isFeatured: false,
      galleryUrls: ['/seed/sunglasses.jpg', '/seed/banner-main.jpg', '/seed/shirt.jpg'],
      variants: [],
    },
    {
      categorySlug: 'home',
      nameAr: 'طقم كوب إسبريسو سيراميك مع صحن حجري',
      slug: 'ceramic-espresso-set',
      sku: 'PRD-CF-01',
      shortDescriptionAr: 'كوب زيتوني مطفي مع صينية ترافرتين وملعقة نحاسية.',
      descriptionAr: 'حوّل لحظة قهوتك الصباحية إلى طقس هادئ مع هذا الطقم المتناسق المصنوع يدوياً من السيراميك والحجر الطبيعي.',
      priceYer: 8400,
      compareAtPriceYer: null,
      stock: 18,
      hasVariants: false,
      isFeatured: true,
      galleryUrls: ['/seed/coffee.jpg', '/seed/banner-offers.jpg', '/seed/vase.jpg'],
      variants: [],
    },
  ];

  for (const prod of productDefs) {
    const existing = await sql<[{ id: string }]>`SELECT "id" FROM "Product" WHERE "slug" = ${prod.slug}`;
    if (existing.length > 0) {
      const productId = existing[0].id;
      const imgs = await sql<Array<{ url: string; isPrimary: boolean; sortOrder: number }>>`
        SELECT "url", "isPrimary", "sortOrder" FROM "ProductImage" WHERE "productId" = ${productId}
      `;
      const existingUrls = new Set(imgs.map((i) => i.url));
      let hasPrimary = imgs.some((i) => i.isPrimary);
      let nextSortOrder = imgs.length > 0 ? Math.max(...imgs.map((i) => i.sortOrder)) + 1 : 0;

      for (let idx = 0; idx < prod.galleryUrls.length; idx += 1) {
        const url = prod.galleryUrls[idx];
        if (existingUrls.has(url)) continue;
        const makePrimary = !hasPrimary && idx === 0;
        await sql`
          INSERT INTO "ProductImage" ("id", "productId", "url", "altAr", "isPrimary", "sortOrder", "createdAt")
          VALUES (${newId()}, ${productId}, ${url}, ${idx === 0 ? prod.nameAr : `${prod.nameAr} — صورة إضافية ${idx}`}, ${makePrimary}, ${nextSortOrder}, NOW() AT TIME ZONE 'UTC')
        `;
        existingUrls.add(url);
        if (makePrimary) hasPrimary = true;
        nextSortOrder += 1;
      }
      continue;
    }

    const categoryId = categories.get(prod.categorySlug);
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
          ${prod.compareAtPriceYer}, ${prod.stock}, 5, ${prod.hasVariants},
          ${prod.isFeatured}, true, NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
        )
      `;

      for (let idx = 0; idx < prod.galleryUrls.length; idx += 1) {
        await tx`
          INSERT INTO "ProductImage" ("id", "productId", "url", "altAr", "isPrimary", "sortOrder", "createdAt")
          VALUES (
            ${newId()}, ${productId}, ${prod.galleryUrls[idx]},
            ${idx === 0 ? prod.nameAr : `${prod.nameAr} — صورة إضافية ${idx}`},
            ${idx === 0}, ${idx}, NOW() AT TIME ZONE 'UTC'
          )
        `;
      }

      if (prod.hasVariants) {
        for (let i = 0; i < prod.variants.length; i += 1) {
          const v = prod.variants[i];
          await tx`
            INSERT INTO "ProductVariant" (
              "id", "productId", "labelAr", "attributes", "sku", "priceYer",
              "stock", "isActive", "sortOrder", "createdAt", "updatedAt"
            ) VALUES (
              ${newId()}, ${productId}, ${v.labelAr}, ${tx.json(v.attributes)},
              ${v.sku}, ${v.priceYer}, ${v.stock}, true, ${i},
              NOW() AT TIME ZONE 'UTC', NOW() AT TIME ZONE 'UTC'
            )
          `;
        }
      }
    });
  }

  console.log(`✅ Seed completed. Admin phone: ${adminPhone}`);
}

main()
  .catch((err) => {
    console.error('❌ Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await sql.end();
  });
