export const config = {
  matcher: [
    '/',
    '/products',
    '/products/:path*',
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

interface SiteMetaPayload {
  settings?: {
    storeNameAr?: string;
    storeNameEn?: string;
    taglineAr?: string;
    descriptionAr?: string;
    logoUrl?: string | null;
    faviconUrl?: string | null;
    ogImageUrl?: string | null;
    seoTitle?: string;
    seoDescription?: string;
    showSarEquivalent?: boolean;
    primaryCurrencyLabel?: string;
    secondaryCurrencyLabel?: string;
  };
}

interface ProductMetaPayload {
  product?: {
    nameAr?: string;
    shortDescriptionAr?: string;
    descriptionAr?: string;
    priceYer?: number;
    priceSar?: number;
    primaryImageUrl?: string | null;
    images?: Array<{ url?: string }>;
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveAbsUrl(raw: string | null | undefined, origin: string): string {
  const val = raw?.trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('/')) return `${origin}${val}`;
  return `${origin}/${val}`;
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function truncateText(value: string, maxLen = 190): string {
  const cleaned = value.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 2500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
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

  // Fetch static index.html in parallel with live site settings (+ product if on /products/:slug)
  const productMatch = /^\/products\/([^/]+)\/?$/.exec(pathname);
  const productSlug = productMatch ? decodeURIComponent(productMatch[1]) : null;

  const htmlReq = fetch(new URL('/index.html', origin), {
    headers: { 'x-meta-bypass': '1' },
  });

  const sitePromise = fetchJsonWithTimeout<SiteMetaPayload>(`${API_BASE}/site`, 2500);
  const productPromise = productSlug
    ? fetchJsonWithTimeout<ProductMetaPayload>(
        `${API_BASE}/products/${encodeURIComponent(productSlug)}`,
        2500
      )
    : Promise.resolve(null);

  const [htmlRes, siteData, productData] = await Promise.all([
    htmlReq,
    sitePromise,
    productPromise,
  ]);

  if (!htmlRes.ok) {
    return new Response(null, { headers: { 'x-middleware-next': '1' } });
  }

  let html = await htmlRes.text();
  const s = siteData?.settings;

  const storeNameAr = s?.storeNameAr?.trim() || 'بارادايس';
  const storeNameEn = s?.storeNameEn?.trim() || 'Paradise';
  const primaryLabel = s?.primaryCurrencyLabel?.trim() || 'ر.ي';
  const secondaryLabel = s?.secondaryCurrencyLabel?.trim() || 'ر.س';

  let title = s?.seoTitle?.trim() || `${storeNameAr} | ${storeNameEn}`;
  let description = truncateText(
    s?.seoDescription?.trim() || s?.descriptionAr?.trim() || s?.taglineAr?.trim() || storeNameAr
  );
  let ogType = 'website';
  let ogImage = resolveAbsUrl(
    s?.ogImageUrl || s?.logoUrl || '/brand/paradise-og-share.png',
    origin
  );
  let ogImageAlt = storeNameAr;
  const faviconUrl = resolveAbsUrl(s?.faviconUrl || '/brand/paradise-favicon.png', origin);

  const prod = productData?.product;
  if (prod?.nameAr) {
    title = `${prod.nameAr} | ${storeNameAr}`;
    const priceYer = Number(prod.priceYer ?? 0);
    const priceSar = Number(prod.priceSar ?? 0);
    const pricePart =
      priceYer > 0
        ? `السعر: ${formatNumber(priceYer)} ${primaryLabel}${
            s?.showSarEquivalent !== false && priceSar > 0
              ? ` (≈ ${formatNumber(priceSar)} ${secondaryLabel})`
              : ''
          }`
        : '';
    const detailText = prod.shortDescriptionAr?.trim() || prod.descriptionAr?.trim() || '';
    description = truncateText(
      [pricePart, detailText].filter(Boolean).join(' — ') || storeNameAr
    );
    ogType = 'product';
    ogImage = resolveAbsUrl(
      prod.primaryImageUrl || prod.images?.[0]?.url || s?.ogImageUrl || '/brand/paradise-og-share.png',
      origin
    );
    ogImageAlt = prod.nameAr;
  }

  const canonicalUrl = `${origin}${pathname}`;
  const metaBlock = [
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="icon" href="${escapeHtml(faviconUrl)}" />`,
    `<link rel="apple-touch-icon" href="${escapeHtml(faviconUrl)}" />`,
    `<meta name="description" content="${escapeHtml(description)}" />`,
    `<meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `<meta property="og:locale" content="ar_YE" />`,
    `<meta property="og:site_name" content="${escapeHtml(storeNameAr)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}" />` : '',
    ogImage ? `<meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />` : '',
    ogImage ? `<meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />` : '',
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
    ogImage ? `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />` : '',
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

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, s-maxage=60, stale-while-revalidate=300',
    },
  });
}
