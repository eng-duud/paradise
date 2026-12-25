/**
 * Pure, dependency-free SEO builders shared across:
 * - Vercel Edge middleware (`middleware.ts`)
 * - React client SPA (`src/lib/seo.ts`)
 * - Node `tsx --test` unit tests (`seo.test.ts`)
 *
 * Strictly zero external imports so Deno, Node, Vite, and Edge esbuild all compile cleanly.
 */

export const GOOGLE_SITE_VERIFICATION_DEFAULT = 'dsSLrR6CiBbSWyvHSZ6fdVRMISHIZ5xShaLGQ9bit50';

export const PRIVATE_DISALLOW_PATHS = [
  '/cart',
  '/checkout',
  '/auth',
  '/activate-account',
  '/account/',
  '/orders/',
  '/track-order',
  '/api/',
] as const;

export interface SeoSiteSettings {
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

export interface SeoShippingZone {
  nameAr: string;
  feeYer: number;
  feeSar?: number;
  estimatedDaysAr?: string;
}

export interface SeoCategoryItem {
  slug: string;
  nameAr: string;
  descriptionAr?: string;
  imageUrl?: string | null;
  productCount?: number;
  updatedAt?: string;
}

export interface SeoProductVariantItem {
  sku?: string | null;
  labelAr: string;
  effectivePriceYer: number;
  stock: number;
}

export interface SeoProductItem {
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

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function resolveAbsoluteUrl(raw: string | null | undefined, origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const val = raw?.trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('/')) return `${cleanOrigin}${val}`;
  return `${cleanOrigin}/${val}`;
}

export function isNoIndexRoute(pathname: string): boolean {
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

export function normalizeSeoTitle(rawTitle: string, maxLen = 60): string {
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

export function normalizeSeoDescription(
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
export function buildRobotsTxt(origin: string): string {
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

export function buildSitemapXml(params: {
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
export function buildLlmsTxt(params: {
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

export interface JsonLdGraphParams {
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
export function buildJsonLdGraph(params: JsonLdGraphParams): Record<string, unknown> {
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
export function buildEdgeSsrShell(params: {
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
