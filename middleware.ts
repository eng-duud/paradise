// Self-contained Vercel Edge Routing Middleware (zero external imports)
// Source of truth for SEO helpers: supabase/functions/_shared/seo.ts

const GOOGLE_SITE_VERIFICATION_DEFAULT = 'dsSLrR6CiBbSWyvHSZ6fdVRMISHIZ5xShaLGQ9bit50';

const PRIVATE_DISALLOW_PATHS = [
  '/cart',
  '/checkout',
  '/auth',
  '/activate-account',
  '/account/',
  '/orders/',
  '/track-order',
  '/api/',
] as const;

interface SeoSiteSettings {
  storeNameAr?: string;
  storeNameEn?: string;
  taglineAr?: string;
  descriptionAr?: string;
  logoUrl?: string | null;
  faviconUrl?: string | null;
  ogImageUrl?: string | null;
  contactPhone?: string;
  contactWhatsappDisplay?: string;
  contactEmail?: string;
  addressAr?: string;
  workingHoursAr?: string;
  socialLinks?: Record<string, string | null | undefined>;
  footerAboutAr?: string;
  shippingPolicyAr?: string;
  returnPolicyAr?: string;
  showSarEquivalent?: boolean;
  primaryCurrencyLabel?: string;
  secondaryCurrencyLabel?: string;
  seoTitle?: string;
  seoDescription?: string;
  updatedAt?: string;
}

interface SeoShippingZone {
  nameAr: string;
  feeYer: number;
  feeSar?: number;
  estimatedDaysAr?: string;
}

interface SeoCategoryItem {
  slug: string;
  nameAr: string;
  descriptionAr?: string;
  imageUrl?: string | null;
  productCount?: number;
  updatedAt?: string;
}

interface SeoProductVariantItem {
  sku?: string | null;
  labelAr: string;
  effectivePriceYer: number;
  stock: number;
}

interface SeoProductItem {
  slug: string;
  nameAr: string;
  shortDescriptionAr?: string;
  descriptionAr?: string;
  priceYer: number;
  priceSar?: number;
  compareAtPriceYer?: number | null;
  sku?: string | null;
  primaryImageUrl?: string | null;
  imageUrls?: string[];
  categorySlug?: string | null;
  categoryNameAr?: string | null;
  inStock: boolean;
  isFeatured?: boolean;
  updatedAt?: string;
  hasVariants?: boolean;
  variants?: SeoProductVariantItem[];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function resolveAbsoluteUrl(raw: string | null | undefined, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const val = raw?.trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('/')) return `${cleanOrigin}${val}`;
  return `${cleanOrigin}/${val}`;
}

function isNoIndexRoute(pathname: string): boolean {
  const p = pathname.toLowerCase();
  return (
    p === '/cart' ||
    p === '/checkout' ||
    p === '/auth' ||
    p === '/activate-account' ||
    p === '/track-order' ||
    p === '/account' ||
    p.startsWith('/account/') ||
    p.startsWith('/orders/')
  );
}

function truncateAtWord(text: string, maxLen: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[\s،,.\-—|]+$/, '')}…`;
}

function normalizeSeoTitle(rawTitle: string, maxLen = 60): string {
  const cleaned = rawTitle.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;

  // If title has an em-dash or hyphen tagline after the brand, trim cleanly at that boundary first
  const parts = cleaned.split(/\s+[—–-]\s+/);
  if (parts.length > 1) {
    const head = parts[0].trim();
    if (head.length >= 10 && head.length <= maxLen) {
      return head;
    }
  }
  return truncateAtWord(cleaned, maxLen);
}

function normalizeSeoDescription(
  parts: Array<string | null | undefined>,
  fallback: string,
  minLen = 110,
  maxLen = 160
): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const cleaned = (part ?? '').replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(cleaned);
  }

  let combined = '';
  for (const chunk of unique) {
    if (!combined) {
      combined = chunk;
    } else if (combined.length < minLen) {
      combined = `${combined} — ${chunk}`;
    } else {
      break;
    }
    if (combined.length >= maxLen) break;
  }

  if (!combined) {
    combined = fallback.replace(/\s+/g, ' ').trim();
  }
  return truncateAtWord(combined, maxLen);
}

function formatPriceNumber(amount: number): string {
  return Math.round(amount).toLocaleString('en-US');
}

function toDateOnly(iso?: string): string {
  if (!iso) return new Date().toISOString().slice(0, 10);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * RFC 9309 robots.txt with deliberate crawler groups for Google + AI search bots.
 * Never exposes any secret admin path.
 */
function buildRobotsTxt(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const disallowLines = PRIVATE_DISALLOW_PATHS.map((p) => `Disallow: ${p}`);
  const agents = [
    '*',
    'Googlebot',
    'OAI-SearchBot',
    'GPTBot',
    'ClaudeBot',
    'Claude-SearchBot',
    'PerplexityBot',
    'Google-Extended',
  ];

  const blocks = agents.map((ua) =>
    [`User-agent: ${ua}`, 'Allow: /', ...disallowLines].join('\n')
  );

  return `${blocks.join('\n\n')}\n\nSitemap: ${cleanOrigin}/sitemap.xml\n`;
}

function buildSitemapXml(params: {
  origin: string;
  categories: SeoCategoryItem[];
  products: SeoProductItem[];
  siteUpdatedAt?: string;
}): string {
  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const siteLastmod = toDateOnly(params.siteUpdatedAt);

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ];

  const pushUrl = (
    loc: string,
    lastmod: string,
    changefreq: string,
    priority: string,
    images: Array<{ url: string; title?: string }> = []
  ) => {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    lines.push(`    <changefreq>${changefreq}</changefreq>`);
    lines.push(`    <priority>${priority}</priority>`);
    for (const img of images.slice(0, 5)) {
      const absImg = resolveAbsoluteUrl(img.url, cleanOrigin);
      if (!absImg) continue;
      lines.push('    <image:image>');
      lines.push(`      <image:loc>${escapeXml(absImg)}</image:loc>`);
      if (img.title) {
        lines.push(`      <image:title>${escapeXml(img.title)}</image:title>`);
      }
      lines.push('    </image:image>');
    }
    lines.push('  </url>');
  };

  pushUrl(`${cleanOrigin}/`, siteLastmod, 'daily', '1.0');
  pushUrl(`${cleanOrigin}/products`, siteLastmod, 'daily', '0.9');

  for (const cat of params.categories) {
    const slug = cat.slug?.trim();
    if (!slug) continue;
    const loc = `${cleanOrigin}/category/${encodeURIComponent(slug)}`;
    const imgs = cat.imageUrl ? [{ url: cat.imageUrl, title: cat.nameAr }] : [];
    pushUrl(loc, toDateOnly(cat.updatedAt ?? params.siteUpdatedAt), 'weekly', '0.85', imgs);
  }

  for (const prod of params.products) {
    const slug = prod.slug?.trim();
    if (!slug) continue;
    const loc = `${cleanOrigin}/products/${encodeURIComponent(slug)}`;
    const rawImgs =
      prod.imageUrls && prod.imageUrls.length > 0
        ? prod.imageUrls
        : prod.primaryImageUrl
          ? [prod.primaryImageUrl]
          : [];
    const imgs = rawImgs.map((u) => ({ url: u, title: prod.nameAr }));
    pushUrl(loc, toDateOnly(prod.updatedAt ?? params.siteUpdatedAt), 'weekly', '0.8', imgs);
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}

/**
 * llmstxt.org compliant Markdown overview for AI search & agent discovery.
 */
function buildLlmsTxt(params: {
  origin: string;
  settings: SeoSiteSettings;
  shippingZones: SeoShippingZone[];
  categories: SeoCategoryItem[];
  products: SeoProductItem[];
}): string {
  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const s = params.settings;
  const storeAr = s.storeNameAr?.trim() || 'بارادايس';
  const storeEn = s.storeNameEn?.trim() || 'Paradise';
  const summary =
    s.seoDescription?.trim() ||
    s.descriptionAr?.trim() ||
    s.taglineAr?.trim() ||
    `${storeAr} (${storeEn}) متجر إلكتروني عربي`;
  const primaryLabel = s.primaryCurrencyLabel?.trim() || 'ر.ي';
  const secondaryLabel = s.secondaryCurrencyLabel?.trim() || 'ر.س';

  const out: string[] = [
    `# ${storeAr} (${storeEn})`,
    '',
    `> ${summary.replace(/\s+/g, ' ').trim()}`,
    '',
    `Website: [${storeAr}](${cleanOrigin}/)`,
    `Language: Arabic (RTL, ar-YE)`,
    `Primary Currency: YER (${primaryLabel})${s.showSarEquivalent !== false ? `, with equivalent SAR (${secondaryLabel}) pricing` : ''}`,
  ];

  if (params.shippingZones.length > 0) {
    const cities = params.shippingZones.map((z) => z.nameAr).join('، ');
    out.push(`Shipping Coverage: ${cities}`);
  }
  if (s.addressAr?.trim()) out.push(`Location: ${s.addressAr.trim()}`);
  if (s.workingHoursAr?.trim()) out.push(`Working Hours: ${s.workingHoursAr.trim()}`);
  if (s.contactPhone?.trim()) out.push(`Phone: ${s.contactPhone.trim()}`);
  if (s.contactEmail?.trim()) out.push(`Email: ${s.contactEmail.trim()}`);
  if (s.shippingPolicyAr?.trim()) {
    out.push(`Shipping Policy: ${truncateAtWord(s.shippingPolicyAr, 220)}`);
  }
  if (s.returnPolicyAr?.trim()) {
    out.push(`Return Policy: ${truncateAtWord(s.returnPolicyAr, 220)}`);
  }

  if (params.categories.length > 0) {
    out.push('', '## Categories');
    for (const cat of params.categories) {
      const desc = cat.descriptionAr?.trim() ? `: ${truncateAtWord(cat.descriptionAr, 100)}` : '';
      out.push(`- [${cat.nameAr}](${cleanOrigin}/category/${encodeURIComponent(cat.slug)})${desc}`);
    }
  }

  if (params.products.length > 0) {
    out.push('', '## Featured & Active Products');
    for (const prod of params.products.slice(0, 40)) {
      const status = prod.inStock ? 'متوفر' : 'غير متوفر حالياً';
      const priceStr = `${formatPriceNumber(prod.priceYer)} ${primaryLabel}`;
      const desc = prod.shortDescriptionAr?.trim()
        ? ` — ${truncateAtWord(prod.shortDescriptionAr, 90)}`
        : '';
      out.push(
        `- [${prod.nameAr}](${cleanOrigin}/products/${encodeURIComponent(prod.slug)}): ${priceStr} (${status})${desc}`
      );
    }
  }

  out.push(
    '',
    '## Helpful Links',
    `- [All Products](${cleanOrigin}/products)`,
    `- [XML Sitemap](${cleanOrigin}/sitemap.xml)`,
    ''
  );

  return out.join('\n');
}

interface JsonLdGraphParams {
  origin: string;
  canonicalUrl: string;
  pageType: 'home' | 'catalog' | 'category' | 'product';
  settings: SeoSiteSettings;
  shippingZones?: SeoShippingZone[];
  category?: SeoCategoryItem | null;
  product?: SeoProductItem | null;
  listProducts?: SeoProductItem[];
}

/**
 * Builds a Google-2026-compliant Schema.org @graph payload.
 * Never emits deprecated HowTo or FAQPage rich-result markup.
 */
function buildJsonLdGraph(params: JsonLdGraphParams): Record<string, unknown> {
  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const s = params.settings;
  const storeAr = s.storeNameAr?.trim() || 'بارادايس';
  const storeEn = s.storeNameEn?.trim() || 'Paradise';
  const orgId = `${cleanOrigin}/#organization`;
  const siteId = `${cleanOrigin}/#website`;

  const logoUrl = resolveAbsoluteUrl(s.logoUrl || '/brand/paradise-logo.png', cleanOrigin);
  const ogImgUrl = resolveAbsoluteUrl(
    s.ogImageUrl || s.logoUrl || '/brand/paradise-og-share.png',
    cleanOrigin
  );

  const sameAs = Object.values(s.socialLinks ?? {})
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => /^https?:\/\//i.test(u));

  const zones = params.shippingZones ?? [];
  const areaServed =
    zones.length > 0
      ? zones.map((z) => ({ '@type': 'City', name: z.nameAr }))
      : [{ '@type': 'Country', name: 'اليمن' }];

  const organization: Record<string, unknown> = {
    '@type': ['Organization', 'OnlineStore'],
    '@id': orgId,
    name: storeAr,
    alternateName: storeEn,
    url: `${cleanOrigin}/`,
    ...(logoUrl ? { logo: { '@type': 'ImageObject', url: logoUrl } } : {}),
    ...(ogImgUrl ? { image: ogImgUrl } : {}),
    description: s.seoDescription?.trim() || s.descriptionAr?.trim() || s.taglineAr?.trim() || storeAr,
    ...(s.contactPhone?.trim() ? { telephone: s.contactPhone.trim() } : {}),
    ...(s.contactEmail?.trim() ? { email: s.contactEmail.trim() } : {}),
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'YE',
      ...(s.addressAr?.trim() ? { streetAddress: s.addressAr.trim() } : {}),
    },
    areaServed,
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };

  const website: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': siteId,
    url: `${cleanOrigin}/`,
    name: `${storeAr} | ${storeEn}`,
    inLanguage: 'ar',
    publisher: { '@id': orgId },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${cleanOrigin}/products?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };

  const graph: Array<Record<string, unknown>> = [organization, website];

  if (params.pageType === 'catalog' || params.pageType === 'category') {
    const breadcrumbs: Array<Record<string, unknown>> = [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${cleanOrigin}/` },
      { '@type': 'ListItem', position: 2, name: 'المنتجات', item: `${cleanOrigin}/products` },
    ];
    if (params.pageType === 'category' && params.category) {
      breadcrumbs.push({
        '@type': 'ListItem',
        position: 3,
        name: params.category.nameAr,
        item: `${cleanOrigin}/category/${encodeURIComponent(params.category.slug)}`,
      });
    }
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs,
    });

    const items = (params.listProducts ?? []).slice(0, 24).map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: `${cleanOrigin}/products/${encodeURIComponent(p.slug)}`,
      name: p.nameAr,
      ...(p.primaryImageUrl
        ? { image: resolveAbsoluteUrl(p.primaryImageUrl, cleanOrigin) }
        : {}),
    }));

    graph.push({
      '@type': 'CollectionPage',
      '@id': `${params.canonicalUrl}#collection`,
      url: params.canonicalUrl,
      name: params.category ? params.category.nameAr : 'جميع المنتجات',
      isPartOf: { '@id': siteId },
      inLanguage: 'ar',
      ...(items.length > 0
        ? {
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: items.length,
              itemListElement: items,
            },
          }
        : {}),
    });
  }

  if (params.pageType === 'product' && params.product) {
    const prod = params.product;
    const breadcrumbs: Array<Record<string, unknown>> = [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${cleanOrigin}/` },
      { '@type': 'ListItem', position: 2, name: 'المنتجات', item: `${cleanOrigin}/products` },
    ];
    if (prod.categorySlug && prod.categoryNameAr) {
      breadcrumbs.push({
        '@type': 'ListItem',
        position: 3,
        name: prod.categoryNameAr,
        item: `${cleanOrigin}/category/${encodeURIComponent(prod.categorySlug)}`,
      });
    }
    breadcrumbs.push({
      '@type': 'ListItem',
      position: breadcrumbs.length + 1,
      name: prod.nameAr,
      item: params.canonicalUrl,
    });
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs,
    });

    const rawImages =
      prod.imageUrls && prod.imageUrls.length > 0
        ? prod.imageUrls
        : prod.primaryImageUrl
          ? [prod.primaryImageUrl]
          : ogImgUrl
            ? [ogImgUrl]
            : [];
    const absImages = rawImages
      .map((u) => resolveAbsoluteUrl(u, cleanOrigin))
      .filter(Boolean);

    const minShippingFee =
      zones.length > 0
        ? Math.min(...zones.map((z) => Math.max(0, Number(z.feeYer) || 0)))
        : null;

    const shippingDetails =
      minShippingFee !== null
        ? {
            '@type': 'OfferShippingDetails',
            shippingRate: {
              '@type': 'MonetaryAmount',
              value: Math.round(minShippingFee),
              currency: 'YER',
            },
            shippingDestination: {
              '@type': 'DefinedRegion',
              addressCountry: 'YE',
            },
          }
        : undefined;

    const hasMerchantReturnPolicy = s.returnPolicyAr?.trim()
      ? {
          '@type': 'MerchantReturnPolicy',
          applicableCountry: 'YE',
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 7,
          returnMethod: 'https://schema.org/ReturnByMail',
        }
      : undefined;

    const buildOffer = (priceYer: number, inStock: boolean, sku?: string | null) => ({
      '@type': 'Offer',
      url: params.canonicalUrl,
      priceCurrency: 'YER',
      price: Math.round(priceYer),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': orgId },
      ...(sku ? { sku } : {}),
      ...(shippingDetails ? { shippingDetails } : {}),
      ...(hasMerchantReturnPolicy ? { hasMerchantReturnPolicy } : {}),
    });

    const desc =
      prod.descriptionAr?.trim() || prod.shortDescriptionAr?.trim() || prod.nameAr;

    if (prod.hasVariants && prod.variants && prod.variants.length > 0) {
      const prices = prod.variants.map((v) => Math.round(v.effectivePriceYer));
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      graph.push({
        '@type': 'ProductGroup',
        '@id': `${params.canonicalUrl}#product`,
        name: prod.nameAr,
        description: truncateAtWord(desc, 500),
        image: absImages,
        brand: { '@type': 'Brand', name: storeAr },
        ...(prod.categoryNameAr ? { category: prod.categoryNameAr } : {}),
        ...(prod.sku ? { productGroupID: prod.sku } : {}),
        hasVariant: prod.variants.map((v) => ({
          '@type': 'Product',
          name: `${prod.nameAr} — ${v.labelAr}`,
          ...(v.sku ? { sku: v.sku } : {}),
          image: absImages,
          offers: buildOffer(v.effectivePriceYer, v.stock > 0, v.sku),
        })),
        offers:
          minPrice === maxPrice
            ? buildOffer(minPrice, prod.inStock, prod.sku)
            : {
                '@type': 'AggregateOffer',
                url: params.canonicalUrl,
                priceCurrency: 'YER',
                lowPrice: minPrice,
                highPrice: maxPrice,
                offerCount: prod.variants.length,
                availability: prod.inStock
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              },
      });
    } else {
      graph.push({
        '@type': 'Product',
        '@id': `${params.canonicalUrl}#product`,
        name: prod.nameAr,
        description: truncateAtWord(desc, 500),
        ...(prod.sku ? { sku: prod.sku } : {}),
        image: absImages,
        brand: { '@type': 'Brand', name: storeAr },
        ...(prod.categoryNameAr ? { category: prod.categoryNameAr } : {}),
        offers: buildOffer(prod.priceYer, prod.inStock, prod.sku),
      });
    }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/**
 * Semantic Arabic RTL HTML shell injected inside `<div id="root">...</div>` by Edge middleware.
 * Immediately readable by Googlebot, Bingbot, and AI fetchers without executing JavaScript,
 * and seamlessly replaced once React 19 mounts.
 */
function buildEdgeSsrShell(params: {
  origin: string;
  pageType: 'home' | 'catalog' | 'category' | 'product' | 'not-found';
  settings: SeoSiteSettings;
  shippingZones?: SeoShippingZone[];
  categories?: SeoCategoryItem[];
  products?: SeoProductItem[];
  activeCategory?: SeoCategoryItem | null;
  product?: SeoProductItem | null;
  relatedProducts?: SeoProductItem[];
}): string {
  const cleanOrigin = params.origin.replace(/\/+$/, '');
  const s = params.settings;
  const storeAr = s.storeNameAr?.trim() || 'بارادايس';
  const primaryLabel = s.primaryCurrencyLabel?.trim() || 'ر.ي';
  const secondaryLabel = s.secondaryCurrencyLabel?.trim() || 'ر.س';
  const zones = params.shippingZones ?? [];
  const categories = params.categories ?? [];
  const products = params.products ?? [];

  const priceHtml = (priceYer: number, priceSar?: number) => {
    const yer = `${formatPriceNumber(priceYer)} ${escapeHtml(primaryLabel)}`;
    if (s.showSarEquivalent !== false && priceSar && priceSar > 0) {
      return `${yer} (≈ ${formatPriceNumber(priceSar)} ${escapeHtml(secondaryLabel)})`;
    }
    return yer;
  };

  if (params.pageType === 'not-found') {
    return [
      '<main dir="rtl" class="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">',
      '  <h1 class="text-2xl font-extrabold text-olive-deep">الصفحة غير موجودة</h1>',
      `  <p class="text-ink-soft">عذراً، لم يتم العثور على الصفحة المطلوبة في ${escapeHtml(storeAr)}.</p>`,
      '  <nav aria-label="روابط رئيسية" class="flex justify-center gap-4 pt-2">',
      '    <a href="/" class="underline font-bold text-olive">الرئيسية</a>',
      '    <a href="/products" class="underline font-bold text-olive">تصفح المنتجات</a>',
      '  </nav>',
      '</main>',
    ].join('\n');
  }

  const headerNav = [
    '<header dir="rtl" class="border-b border-olive/10 bg-sand-white/90 px-4 py-4">',
    '  <div class="mx-auto max-w-7xl flex items-center justify-between gap-4">',
    `    <a href="/" class="text-lg font-extrabold text-olive-deep">${escapeHtml(storeAr)}</a>`,
    '    <nav aria-label="التنقل الرئيسي" class="flex flex-wrap items-center gap-4 text-sm font-semibold text-olive-deep">',
    '      <a href="/">الرئيسية</a>',
    '      <a href="/products">جميع المنتجات</a>',
    ...categories
      .slice(0, 6)
      .map(
        (c) =>
          `      <a href="/category/${encodeURIComponent(c.slug)}">${escapeHtml(c.nameAr)}</a>`
      ),
    '    </nav>',
    '  </div>',
    '</header>',
  ].join('\n');

  const footer = [
    '<footer dir="rtl" class="mt-12 border-t border-olive/10 bg-sand-soft px-4 py-8 text-sm text-ink-soft">',
    '  <div class="mx-auto max-w-7xl space-y-2">',
    `    <p class="font-bold text-olive-deep">${escapeHtml(storeAr)}</p>`,
    s.footerAboutAr?.trim() ? `    <p>${escapeHtml(truncateAtWord(s.footerAboutAr, 220))}</p>` : '',
    zones.length > 0
      ? `    <p>نغطي التوصيل إلى: ${escapeHtml(zones.map((z) => z.nameAr).join('، '))}.</p>`
      : '',
    '  </div>',
    '</footer>',
  ]
    .filter(Boolean)
    .join('\n');

  if (params.pageType === 'product' && params.product) {
    const p = params.product;
    const imgUrl = resolveAbsoluteUrl(
      p.primaryImageUrl || p.imageUrls?.[0] || s.ogImageUrl,
      cleanOrigin
    );
    const fullDesc = p.descriptionAr?.trim() || p.shortDescriptionAr?.trim() || p.nameAr;
    const related = (params.relatedProducts ?? []).slice(0, 4);

    const body = [
      headerNav,
      '<main dir="rtl" class="mx-auto max-w-7xl px-4 py-8 space-y-6">',
      '  <nav aria-label="مسار التنقل" class="text-sm text-ink-soft flex flex-wrap gap-2">',
      '    <a href="/">الرئيسية</a> / <a href="/products">المنتجات</a>',
      p.categorySlug && p.categoryNameAr
        ? `    / <a href="/category/${encodeURIComponent(p.categorySlug)}">${escapeHtml(p.categoryNameAr)}</a>`
        : '',
      `    / <span>${escapeHtml(p.nameAr)}</span>`,
      '  </nav>',
      '  <article class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">',
      imgUrl
        ? `    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.nameAr)}" width="800" height="800" class="w-full rounded-2xl object-cover aspect-square" />`
        : '',
      '    <div class="space-y-4">',
      `      <h1 class="text-3xl font-extrabold text-olive-deep">${escapeHtml(p.nameAr)}</h1>`,
      `      <p class="text-xl font-bold text-olive">${priceHtml(p.priceYer, p.priceSar)}</p>`,
      `      <p class="font-semibold">${p.inStock ? 'متوفر حالياً في المخزون' : 'نفدت الكمية حالياً'}</p>`,
      p.sku ? `      <p class="text-sm text-ink-soft">رمز المنتج: ${escapeHtml(p.sku)}</p>` : '',
      `      <p class="leading-relaxed text-ink">${escapeHtml(fullDesc)}</p>`,
      p.variants && p.variants.length > 0
        ? `      <ul class="list-disc pr-5 text-sm">${p.variants
            .map(
              (v) =>
                `<li>${escapeHtml(v.labelAr)} — ${formatPriceNumber(v.effectivePriceYer)} ${escapeHtml(primaryLabel)} (${v.stock > 0 ? 'متوفر' : 'غير متوفر'})</li>`
            )
            .join('')}</ul>`
        : '',
      zones.length > 0
        ? `      <p class="text-sm text-ink-soft">الشحن متاح إلى: ${escapeHtml(zones.map((z) => z.nameAr).join('، '))}.</p>`
        : '',
      '    </div>',
      '  </article>',
      related.length > 0
        ? [
            '  <section class="pt-6 space-y-4">',
            '    <h2 class="text-xl font-bold text-olive-deep">منتجات قد تعجبك</h2>',
            '    <ul class="grid grid-cols-2 md:grid-cols-4 gap-4">',
            ...related.map(
              (r) =>
                `      <li><a href="/products/${encodeURIComponent(r.slug)}" class="block font-semibold text-olive-deep">${escapeHtml(r.nameAr)} — ${formatPriceNumber(r.priceYer)} ${escapeHtml(primaryLabel)}</a></li>`
            ),
            '    </ul>',
            '  </section>',
          ].join('\n')
        : '',
      '</main>',
      footer,
    ]
      .filter(Boolean)
      .join('\n');

    return body;
  }

  const isCategory = params.pageType === 'category' && Boolean(params.activeCategory);
  const heading =
    params.pageType === 'home'
      ? storeAr
      : isCategory && params.activeCategory
        ? params.activeCategory.nameAr
        : 'جميع المنتجات';
  const intro =
    params.pageType === 'home'
      ? s.seoDescription?.trim() || s.descriptionAr?.trim() || s.taglineAr?.trim() || ''
      : isCategory && params.activeCategory?.descriptionAr?.trim()
        ? params.activeCategory.descriptionAr.trim()
        : `تصفح تشكيلة منتجات ${storeAr} المختارة بعناية مع شحن موثوق داخل اليمن.`;

  const listProducts = products.slice(0, params.pageType === 'home' ? 12 : 24);

  return [
    headerNav,
    '<main dir="rtl" class="mx-auto max-w-7xl px-4 py-8 space-y-8">',
    '  <section class="space-y-3">',
    `    <h1 class="text-3xl font-extrabold text-olive-deep">${escapeHtml(heading)}</h1>`,
    intro ? `    <p class="max-w-2xl text-ink-soft leading-relaxed">${escapeHtml(intro)}</p>` : '',
    '  </section>',
    categories.length > 0
      ? [
          '  <section class="space-y-3">',
          '    <h2 class="text-2xl font-bold text-olive-deep">الأقسام</h2>',
          '    <ul class="grid grid-cols-2 md:grid-cols-4 gap-4">',
          ...categories.map((cat, idx) => {
            const catImg = cat.imageUrl ? resolveAbsoluteUrl(cat.imageUrl, cleanOrigin) : '';
            const loadingAttr = idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"';
            return [
              '      <li>',
              `        <a href="/category/${encodeURIComponent(cat.slug)}" class="block rounded-2xl bg-sand-white p-3 space-y-2">`,
              catImg
                ? `          <img src="${escapeHtml(catImg)}" alt="${escapeHtml(cat.nameAr)}" width="400" height="500" ${loadingAttr} class="w-full rounded-xl object-cover aspect-[4/5]" />`
                : '',
              `          <span class="block font-bold text-olive-deep">${escapeHtml(cat.nameAr)}</span>`,
              '        </a>',
              '      </li>',
            ]
              .filter(Boolean)
              .join('\n');
          }),
          '    </ul>',
          '  </section>',
        ].join('\n')
      : '',
    listProducts.length > 0
      ? [
          '  <section class="space-y-3">',
          `    <h2 class="text-2xl font-bold text-olive-deep">${params.pageType === 'home' ? 'منتجات مميزة' : 'المنتجات المتوفرة'}</h2>`,
          '    <ul class="grid grid-cols-2 md:grid-cols-4 gap-4">',
          ...listProducts.map((p, idx) => {
            const img = resolveAbsoluteUrl(p.primaryImageUrl || p.imageUrls?.[0], cleanOrigin);
            const hasCatImg = categories.some((c) => Boolean(c.imageUrl));
            const loadingAttr = !hasCatImg && idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"';
            return [
              '      <li>',
              `        <article><a href="/products/${encodeURIComponent(p.slug)}" class="block rounded-2xl bg-sand-white p-3 space-y-2">`,
              img
                ? `          <img src="${escapeHtml(img)}" alt="${escapeHtml(p.nameAr)}" width="400" height="400" ${loadingAttr} class="w-full rounded-xl object-cover aspect-square" />`
                : '',
              `          <h3 class="font-bold text-olive-deep">${escapeHtml(p.nameAr)}</h3>`,
              `          <p class="text-sm text-olive font-semibold">${priceHtml(p.priceYer, p.priceSar)}</p>`,
              '        </a></article>',
              '      </li>',
            ]
              .filter(Boolean)
              .join('\n');
          }),
          '    </ul>',
          '  </section>',
        ].join('\n')
      : '',
    s.shippingPolicyAr?.trim() || s.returnPolicyAr?.trim()
      ? [
          '  <section class="space-y-2 text-sm text-ink-soft">',
          s.shippingPolicyAr?.trim()
            ? `    <p><strong>سياسة الشحن:</strong> ${escapeHtml(truncateAtWord(s.shippingPolicyAr, 240))}</p>`
            : '',
          s.returnPolicyAr?.trim()
            ? `    <p><strong>سياسة الاستبدال والاسترجاع:</strong> ${escapeHtml(truncateAtWord(s.returnPolicyAr, 240))}</p>`
            : '',
          '  </section>',
        ]
          .filter(Boolean)
          .join('\n')
      : '',
    '</main>',
    footer,
  ]
    .filter(Boolean)
    .join('\n');
}

export const config = {
  matcher: [
    '/',
    '/robots.txt',
    '/sitemap.xml',
    '/llms.txt',
    '/.well-known/:path*',
    '/products',
    '/products/:path*',
    '/category/:path*',
    '/track-order',
    '/cart',
    '/checkout',
    '/auth',
    '/activate-account',
    '/account/:path*',
    '/orders/:path*',
  ],
};

const API_BASE = 'https://weubqiadsjqvtvqfvhop.supabase.co/functions/v1/api';

interface SitePayload {
  settings?: SeoSiteSettings;
  shippingZones?: SeoShippingZone[];
}

interface SeoCatalogPayload {
  siteUpdatedAt?: string;
  settings?: SeoSiteSettings;
  shippingZones?: SeoShippingZone[];
  categories?: SeoCategoryItem[];
  products?: SeoProductItem[];
}

interface ProductDetailPayload {
  product?: {
    slug?: string;
    nameAr?: string;
    shortDescriptionAr?: string;
    descriptionAr?: string;
    priceYer?: number;
    priceSar?: number;
    sku?: string | null;
    primaryImageUrl?: string | null;
    images?: Array<{ url?: string }>;
    categorySlug?: string | null;
    categoryNameAr?: string | null;
    totalAvailableStock?: number;
    hasVariants?: boolean;
    variants?: Array<{
      sku?: string | null;
      labelAr: string;
      effectivePriceYer: number;
      stock: number;
      isActive?: boolean;
    }>;
  };
  related?: Array<{
    slug: string;
    nameAr: string;
    priceYer: number;
    priceSar?: number;
    primaryImageUrl?: string | null;
    totalAvailableStock?: number;
  }>;
}

interface FetchResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

async function fetchJsonWithStatus<T>(
  url: string,
  timeoutMs = 6000
): Promise<FetchResult<T>> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

async function fetchSeoCatalogWithFallback(timeoutMs = 6000): Promise<SeoCatalogPayload | null> {
  const primary = await fetchJsonWithStatus<SeoCatalogPayload>(`${API_BASE}/seo/catalog`, timeoutMs);
  if (primary.ok && primary.data) return primary.data;

  // Fallback with generous timeout so cold starts never drop products
  const fallbackTimeout = Math.max(timeoutMs, 8000);
  const [siteRes, catRes, prodRes] = await Promise.all([
    fetchJsonWithStatus<SitePayload>(`${API_BASE}/site`, fallbackTimeout),
    fetchJsonWithStatus<{ categories?: SeoCategoryItem[] }>(`${API_BASE}/categories`, fallbackTimeout),
    fetchJsonWithStatus<{
      products?: Array<{
        slug: string;
        nameAr: string;
        shortDescriptionAr?: string;
        priceYer: number;
        priceSar?: number;
        sku?: string | null;
        primaryImageUrl?: string | null;
        images?: Array<{ url?: string }>;
        categorySlug?: string | null;
        categoryNameAr?: string | null;
        totalAvailableStock?: number;
        isFeatured?: boolean;
        createdAt?: string;
      }>;
    }>(`${API_BASE}/products?limit=48`, fallbackTimeout),
  ]);

  if (!siteRes.ok && !catRes.ok && !prodRes.ok) return null;

  return {
    siteUpdatedAt: siteRes.data?.settings?.updatedAt,
    settings: siteRes.data?.settings,
    shippingZones: siteRes.data?.shippingZones ?? [],
    categories: catRes.data?.categories ?? [],
    products: (prodRes.data?.products ?? []).map((p) => ({
      slug: p.slug,
      nameAr: p.nameAr,
      shortDescriptionAr: p.shortDescriptionAr,
      priceYer: p.priceYer,
      priceSar: p.priceSar,
      sku: p.sku ?? null,
      primaryImageUrl: p.primaryImageUrl ?? p.images?.[0]?.url ?? null,
      imageUrls: (p.images ?? []).map((i) => i.url ?? '').filter(Boolean),
      categorySlug: p.categorySlug ?? null,
      categoryNameAr: p.categoryNameAr ?? null,
      inStock: (p.totalAvailableStock ?? 0) > 0,
      isFeatured: p.isFeatured,
      updatedAt: p.createdAt,
    })),
  };
}

function getGoogleVerificationToken(): string {
  try {
    const envToken = (
      globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }
    ).process?.env?.GOOGLE_SITE_VERIFICATION;
    return envToken?.trim() || GOOGLE_SITE_VERIFICATION_DEFAULT;
  } catch {
    return GOOGLE_SITE_VERIFICATION_DEFAULT;
  }
}

export default async function middleware(request: Request): Promise<Response> {
  try {

    if (
      (request.method !== 'GET' && request.method !== 'HEAD') ||
      request.headers.get('x-meta-bypass') === '1'
    ) {
      return new Response(null, { headers: { 'x-middleware-next': '1' } });
    }

    const url = new URL(request.url);
    const origin = url.origin;
    const pathname = url.pathname;

    // 1. Dynamic robots.txt (RFC 9309 + deliberate AI crawler policy, no admin path)
    if (pathname === '/robots.txt') {
      return new Response(buildRobotsTxt(origin), {
        status: 200,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      });
    }

    // 2. Dynamic XML + Image Sitemap (10s cold-start safe timeout; never cache degraded results)
    if (pathname === '/sitemap.xml') {
      const catalog = await fetchSeoCatalogWithFallback(10000);
      const products = catalog?.products ?? [];
      const xml = buildSitemapXml({
        origin,
        categories: catalog?.categories ?? [],
        products,
        siteUpdatedAt: catalog?.siteUpdatedAt,
      });
      return new Response(xml, {
        status: 200,
        headers: {
          'content-type': 'application/xml; charset=utf-8',
          'cache-control':
            products.length > 0
              ? 'public, s-maxage=1800, stale-while-revalidate=86400'
              : 'no-store',
        },
      });
    }

    // 3. Dynamic llms.txt for AI search & agent discovery (10s cold-start safe timeout)
    if (pathname === '/llms.txt') {
      const catalog = await fetchSeoCatalogWithFallback(10000);
      const products = catalog?.products ?? [];
      const md = buildLlmsTxt({
        origin,
        settings: catalog?.settings ?? {},
        shippingZones: catalog?.shippingZones ?? [],
        categories: catalog?.categories ?? [],
        products,
      });
      return new Response(md, {
        status: 200,
        headers: {
          'content-type': 'text/markdown; charset=utf-8',
          'cache-control':
            products.length > 0
              ? 'public, s-maxage=3600, stale-while-revalidate=86400'
              : 'no-store',
        },
      });
    }

    // 4. Real 404 for unknown /.well-known/* endpoints (prevents soft-404 HTML fails in Lighthouse Agentic)
    if (pathname.startsWith('/.well-known/')) {
      return new Response('Not Found', {
        status: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': 'public, s-maxage=3600',
        },
      });
    }

    // 5. HTML storefront routes
    const productMatch = /^\/products\/([^/]+)\/?$/.exec(pathname);
    const categoryMatch = /^\/category\/([^/]+)\/?$/.exec(pathname);
    const productSlug = productMatch ? decodeURIComponent(productMatch[1]) : null;
    const categorySlug = categoryMatch ? decodeURIComponent(categoryMatch[1]) : null;
    const isHome = pathname === '/';
    const isCatalog = pathname === '/products' || pathname === '/products/';
    const isPrivate = isNoIndexRoute(pathname);

    const htmlReq = fetch(new URL('/index.html', origin), {
      headers: { 'x-meta-bypass': '1' },
    });

    // Load only the minimal data needed per route in parallel
    const [htmlRes, catalogData, siteRes, productRes] = await Promise.all([
      htmlReq,
      isHome || isCatalog || categorySlug
        ? fetchSeoCatalogWithFallback()
        : Promise.resolve(null),
      productSlug || isPrivate
        ? fetchJsonWithStatus<SitePayload>(`${API_BASE}/site`, 6000)
        : Promise.resolve(null),
      productSlug
        ? fetchJsonWithStatus<ProductDetailPayload>(
            `${API_BASE}/products/${encodeURIComponent(productSlug)}`,
            6000
          )
        : Promise.resolve(null),
    ]);

    if (!htmlRes.ok) {
      return new Response(null, { headers: { 'x-middleware-next': '1' } });
    }

    let html = await htmlRes.text();
    const s: SeoSiteSettings = catalogData?.settings ?? siteRes?.data?.settings ?? {};
    const shippingZones: SeoShippingZone[] =
      catalogData?.shippingZones ?? siteRes?.data?.shippingZones ?? [];
    const allCategories: SeoCategoryItem[] = catalogData?.categories ?? [];
    const allProducts: SeoProductItem[] = catalogData?.products ?? [];

    const storeNameAr = s.storeNameAr?.trim() || 'بارادايس';
    const storeNameEn = s.storeNameEn?.trim() || 'Paradise';
    const primaryLabel = s.primaryCurrencyLabel?.trim() || 'ر.ي';
    const secondaryLabel = s.secondaryCurrencyLabel?.trim() || 'ر.س';

    const faviconUrl = resolveAbsoluteUrl(s.faviconUrl || '/brand/paradise-favicon.png', origin);
    let ogImage = resolveAbsoluteUrl(
      s.ogImageUrl || s.logoUrl || '/brand/paradise-og-share.png',
      origin
    );
    let ogImageAlt = storeNameAr;
    let ogType = 'website';
    let httpStatus = 200;
    let robotsContent = isPrivate
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    let canonicalUrl = `${origin}${pathname}`;
    let title = normalizeSeoTitle(s.seoTitle?.trim() || `${storeNameAr} | ${storeNameEn}`);
    let description = normalizeSeoDescription(
      [
        s.seoDescription,
        s.descriptionAr,
        s.taglineAr,
        shippingZones.length > 0
          ? `توصيل سريع إلى ${shippingZones.slice(0, 4).map((z) => z.nameAr).join('، ')} وجميع محافظات اليمن.`
          : null,
      ],
      `${storeNameAr} (${storeNameEn}) متجر إلكتروني موثوق في اليمن.`
    );

    let jsonLdGraph: Record<string, unknown> | null = null;
    let ssrHtml: string | null = null;
    const extraProductMeta: string[] = [];

    if (productSlug) {
      const rawProd = productRes?.data?.product;
      if (productRes && productRes.status === 404) {
        httpStatus = 404;
        robotsContent = 'noindex, follow';
        title = normalizeSeoTitle(`المنتج غير موجود | ${storeNameAr}`);
        description = normalizeSeoDescription(
          [`المنتج المطلوب غير متوفر حالياً في ${storeNameAr}. تصفح أحدث المنتجات المتوفرة.`],
          storeNameAr
        );
        ssrHtml = buildEdgeSsrShell({
          origin,
          pageType: 'not-found',
          settings: s,
        });
      } else if (rawProd?.nameAr) {
        const imageUrls = (rawProd.images ?? []).map((i) => i.url ?? '').filter(Boolean);
        const primaryImg = rawProd.primaryImageUrl || imageUrls[0] || s.ogImageUrl;
        const activeVariants = (rawProd.variants ?? []).filter((v) => v.isActive !== false);
        const prodItem: SeoProductItem = {
          slug: rawProd.slug || productSlug,
          nameAr: rawProd.nameAr,
          shortDescriptionAr: rawProd.shortDescriptionAr,
          descriptionAr: rawProd.descriptionAr,
          priceYer: Number(rawProd.priceYer ?? 0),
          priceSar: Number(rawProd.priceSar ?? 0),
          sku: rawProd.sku ?? null,
          primaryImageUrl: primaryImg ?? null,
          imageUrls: imageUrls.length > 0 ? imageUrls : primaryImg ? [primaryImg] : [],
          categorySlug: rawProd.categorySlug ?? null,
          categoryNameAr: rawProd.categoryNameAr ?? null,
          inStock: Number(rawProd.totalAvailableStock ?? 0) > 0,
          hasVariants: Boolean(rawProd.hasVariants),
          variants: activeVariants.map((v) => ({
            sku: v.sku ?? null,
            labelAr: v.labelAr,
            effectivePriceYer: Number(v.effectivePriceYer ?? rawProd.priceYer ?? 0),
            stock: Number(v.stock ?? 0),
          })),
        };

        const relatedItems: SeoProductItem[] = (productRes?.data?.related ?? []).map((r) => ({
          slug: r.slug,
          nameAr: r.nameAr,
          priceYer: Number(r.priceYer ?? 0),
          priceSar: Number(r.priceSar ?? 0),
          primaryImageUrl: r.primaryImageUrl ?? null,
          inStock: Number(r.totalAvailableStock ?? 0) > 0,
        }));

        canonicalUrl = `${origin}/products/${encodeURIComponent(prodItem.slug)}`;
        title = normalizeSeoTitle(`${prodItem.nameAr} | ${storeNameAr}`);
        const priceText =
          prodItem.priceYer > 0
            ? `السعر: ${Math.round(prodItem.priceYer).toLocaleString('en-US')} ${primaryLabel}${
                s.showSarEquivalent !== false && prodItem.priceSar && prodItem.priceSar > 0
                  ? ` (≈ ${Math.round(prodItem.priceSar).toLocaleString('en-US')} ${secondaryLabel})`
                  : ''
              }`
            : '';
        description = normalizeSeoDescription(
          [priceText, prodItem.shortDescriptionAr, prodItem.descriptionAr],
          `${prodItem.nameAr} — متوفر الآن لدى ${storeNameAr}.`
        );
        ogType = 'product';
        if (primaryImg) {
          ogImage = resolveAbsoluteUrl(primaryImg, origin);
        }
        ogImageAlt = prodItem.nameAr;

        if (prodItem.priceYer > 0) {
          extraProductMeta.push(
            `<meta property="product:price:amount" content="${escapeHtml(String(Math.round(prodItem.priceYer)))}" />`,
            `<meta property="product:price:currency" content="YER" />`,
            `<meta property="product:availability" content="${prodItem.inStock ? 'in stock' : 'out of stock'}" />`
          );
        }

        jsonLdGraph = buildJsonLdGraph({
          origin,
          canonicalUrl,
          pageType: 'product',
          settings: s,
          shippingZones,
          product: prodItem,
        });

        ssrHtml = buildEdgeSsrShell({
          origin,
          pageType: 'product',
          settings: s,
          shippingZones,
          categories: allCategories,
          product: prodItem,
          relatedProducts: relatedItems,
        });
      }
    } else if (categorySlug) {
      const activeCat = allCategories.find((c) => c.slug === categorySlug) ?? null;
      if (catalogData && !activeCat) {
        httpStatus = 404;
        robotsContent = 'noindex, follow';
        title = normalizeSeoTitle(`القسم غير موجود | ${storeNameAr}`);
        description = normalizeSeoDescription(
          [`القسم المطلوب غير متوفر حالياً في ${storeNameAr}.`],
          storeNameAr
        );
        ssrHtml = buildEdgeSsrShell({
          origin,
          pageType: 'not-found',
          settings: s,
        });
      } else if (activeCat) {
        const catProducts = allProducts.filter((p) => p.categorySlug === activeCat.slug);
        canonicalUrl = `${origin}/category/${encodeURIComponent(activeCat.slug)}`;
        title = normalizeSeoTitle(`${activeCat.nameAr} | ${storeNameAr}`);
        description = normalizeSeoDescription(
          [
            activeCat.descriptionAr,
            `تصفح أفضل منتجات ${activeCat.nameAr} في متجر ${storeNameAr} مع توصيل سريع داخل اليمن.`,
          ],
          `${activeCat.nameAr} — ${storeNameAr}`
        );
        if (activeCat.imageUrl) {
          ogImage = resolveAbsoluteUrl(activeCat.imageUrl, origin);
        }
        ogImageAlt = activeCat.nameAr;

        jsonLdGraph = buildJsonLdGraph({
          origin,
          canonicalUrl,
          pageType: 'category',
          settings: s,
          shippingZones,
          category: activeCat,
          listProducts: catProducts,
        });

        ssrHtml = buildEdgeSsrShell({
          origin,
          pageType: 'category',
          settings: s,
          shippingZones,
          categories: allCategories,
          products: catProducts,
          activeCategory: activeCat,
        });
      }
    } else if (isCatalog) {
      const catParam = url.searchParams.get('category')?.trim();
      const hasFacetedParams = Boolean(
        url.searchParams.get('search') ||
          url.searchParams.get('sort') ||
          url.searchParams.get('minPrice') ||
          url.searchParams.get('maxPrice') ||
          url.searchParams.get('inStock') ||
          url.searchParams.get('page')
      );

      if (catParam && !hasFacetedParams) {
        canonicalUrl = `${origin}/category/${encodeURIComponent(catParam)}`;
      } else {
        canonicalUrl = `${origin}/products`;
      }

      const activeCat = catParam ? allCategories.find((c) => c.slug === catParam) ?? null : null;
      const filteredProducts = activeCat
        ? allProducts.filter((p) => p.categorySlug === activeCat.slug)
        : allProducts;

      title = normalizeSeoTitle(
        activeCat ? `${activeCat.nameAr} | ${storeNameAr}` : `جميع المنتجات | ${storeNameAr}`
      );
      description = normalizeSeoDescription(
        [
          activeCat?.descriptionAr,
          `تصفح جميع منتجات ${storeNameAr} المتوفرة مع عرض السعر بالريال اليمني والسعودي وتوصيل لجميع المحافظات.`,
        ],
        `جميع منتجات ${storeNameAr}`
      );

      jsonLdGraph = buildJsonLdGraph({
        origin,
        canonicalUrl,
        pageType: activeCat ? 'category' : 'catalog',
        settings: s,
        shippingZones,
        category: activeCat,
        listProducts: filteredProducts,
      });

      ssrHtml = buildEdgeSsrShell({
        origin,
        pageType: activeCat ? 'category' : 'catalog',
        settings: s,
        shippingZones,
        categories: allCategories,
        products: filteredProducts,
        activeCategory: activeCat,
      });
    } else if (isHome) {
      canonicalUrl = `${origin}/`;
      jsonLdGraph = buildJsonLdGraph({
        origin,
        canonicalUrl,
        pageType: 'home',
        settings: s,
        shippingZones,
      });

      const featured = allProducts.filter((p) => p.isFeatured);
      ssrHtml = buildEdgeSsrShell({
        origin,
        pageType: 'home',
        settings: s,
        shippingZones,
        categories: allCategories,
        products: featured.length > 0 ? featured : allProducts,
      });
    }

    const verificationToken = getGoogleVerificationToken();
    const metaBlock = [
      `<title>${escapeHtml(title)}</title>`,
      `<meta name="description" content="${escapeHtml(description)}" />`,
      `<meta name="robots" content="${escapeHtml(robotsContent)}" />`,
      `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
      verificationToken
        ? `<meta name="google-site-verification" content="${escapeHtml(verificationToken)}" />`
        : '',
      `<link rel="icon" href="${escapeHtml(faviconUrl)}" />`,
      `<link rel="apple-touch-icon" href="${escapeHtml(faviconUrl)}" />`,
      `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
      `<meta property="og:locale" content="ar_YE" />`,
      `<meta property="og:site_name" content="${escapeHtml(storeNameAr)}" />`,
      `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
      `<meta property="og:title" content="${escapeHtml(title)}" />`,
      `<meta property="og:description" content="${escapeHtml(description)}" />`,
      ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : '',
      ogImage ? `<meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />` : '',
      ogImage ? `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />` : '',
      ...extraProductMeta,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
      `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
      ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />` : '',
      jsonLdGraph
        ? `<script id="paradise-jsonld" type="application/ld+json">${safeJsonLd(jsonLdGraph)}</script>`
        : '',
    ]
      .filter(Boolean)
      .join('\n    ');

    if (html.includes('<!-- OG_META_START -->') && html.includes('<!-- OG_META_END -->')) {
      html = html.replace(
        /<!-- OG_META_START -->[\s\S]*?<!-- OG_META_END -->/,
        `<!-- OG_META_START -->\n    ${metaBlock}\n    <!-- OG_META_END -->`
      );
    } else {
      html = html.replace('</head>', `    ${metaBlock}\n  </head>`);
    }

    if (ssrHtml) {
      html = html.replace('<div id="root"></div>', `<div id="root">${ssrHtml}</div>`);
    }

    return new Response(html, {
      status: httpStatus,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': isPrivate
          ? 'private, no-store'
          : httpStatus === 404
            ? 'public, s-maxage=30'
            : 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  } catch {
    return new Response(null, { headers: { 'x-middleware-next': '1' } });
  }
}
