import {
  GOOGLE_SITE_VERIFICATION_DEFAULT,
  buildEdgeSsrShell,
  buildJsonLdGraph,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  escapeHtml,
  isNoIndexRoute,
  normalizeSeoDescription,
  normalizeSeoTitle,
  resolveAbsoluteUrl,
  safeJsonLd,
  type SeoCategoryItem,
  type SeoProductItem,
  type SeoShippingZone,
  type SeoSiteSettings,
} from './supabase/functions/_shared/seo';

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
  timeoutMs = 3500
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

async function fetchSeoCatalogWithFallback(): Promise<SeoCatalogPayload | null> {
  const primary = await fetchJsonWithStatus<SeoCatalogPayload>(`${API_BASE}/seo/catalog`, 3500);
  if (primary.ok && primary.data) return primary.data;

  // Fallback during rolling Edge Function deploy before /seo/catalog is live
  const [siteRes, catRes, prodRes] = await Promise.all([
    fetchJsonWithStatus<SitePayload>(`${API_BASE}/site`, 3000),
    fetchJsonWithStatus<{ categories?: SeoCategoryItem[] }>(`${API_BASE}/categories`, 3000),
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
    }>(`${API_BASE}/products?limit=48`, 3000),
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

  // 2. Dynamic XML + Image Sitemap
  if (pathname === '/sitemap.xml') {
    const catalog = await fetchSeoCatalogWithFallback();
    const xml = buildSitemapXml({
      origin,
      categories: catalog?.categories ?? [],
      products: catalog?.products ?? [],
      siteUpdatedAt: catalog?.siteUpdatedAt,
    });
    return new Response(xml, {
      status: 200,
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, s-maxage=300, stale-while-revalidate=600',
      },
    });
  }

  // 3. Dynamic llms.txt for AI search & agent discovery
  if (pathname === '/llms.txt') {
    const catalog = await fetchSeoCatalogWithFallback();
    const md = buildLlmsTxt({
      origin,
      settings: catalog?.settings ?? {},
      shippingZones: catalog?.shippingZones ?? [],
      categories: catalog?.categories ?? [],
      products: catalog?.products ?? [],
    });
    return new Response(md, {
      status: 200,
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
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
      ? fetchJsonWithStatus<SitePayload>(`${API_BASE}/site`, 3500)
      : Promise.resolve(null),
    productSlug
      ? fetchJsonWithStatus<ProductDetailPayload>(
          `${API_BASE}/products/${encodeURIComponent(productSlug)}`,
          3500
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
}
