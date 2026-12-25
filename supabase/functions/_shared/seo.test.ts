import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEdgeSsrShell,
  buildJsonLdGraph,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  isNoIndexRoute,
  normalizeSeoDescription,
  normalizeSeoTitle,
  safeJsonLd,
} from './seo.ts';

const MOCK_SETTINGS = {
  storeNameAr: 'بارادايس',
  storeNameEn: 'Paradise',
  taglineAr: 'فخامة الاختيار بلمسة رملية دافئة وأصالة عصرية',
  descriptionAr: 'متجر بارادايس في اليمن للعطور الفاخرة والإكسسوارات والهدايا والمنتجات المختارة بعناية مع شحن سريع.',
  logoUrl: '/brand/paradise-logo.png',
  ogImageUrl: 'https://res.cloudinary.com/demo/image/upload/og.jpg',
  contactPhone: '+967776626456',
  addressAr: 'صنعاء، اليمن',
  shippingPolicyAr: 'شحن خلال 1-4 أيام لجميع المحافظات اليمنية.',
  returnPolicyAr: 'استبدال واسترجاع خلال 7 أيام من الاستلام.',
  showSarEquivalent: true,
  primaryCurrencyLabel: 'ر.ي',
  secondaryCurrencyLabel: 'ر.س',
  socialLinks: { instagram: 'https://instagram.com/paradise', telegram: 'https://t.me/paradise' },
};

const MOCK_ZONES = [
  { nameAr: 'صنعاء', feeYer: 1500, estimatedDaysAr: '1-2 يوم' },
  { nameAr: 'عدن', feeYer: 2500, estimatedDaysAr: '2-3 أيام' },
];

const MOCK_CATEGORIES = [
  {
    slug: 'perfumes-oud',
    nameAr: 'العطور والعود',
    descriptionAr: 'توليفات عطرية شرقية فاخرة ودهن عود طبيعي',
    imageUrl: '/demo-products/cat-perfumes-oud.jpg',
    productCount: 5,
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
];

const MOCK_PRODUCTS = [
  {
    slug: 'paradise-sands-perfume',
    nameAr: 'عطر رمال بارادايس',
    shortDescriptionAr: 'عطر شرقي دافئ بالعود والفانيليا',
    descriptionAr: 'عطر فاخر ثابت يناسب جميع الأوقات مع لمسة من العنبر والعود.',
    priceYer: 18500,
    priceSar: 133,
    sku: 'PRD-001',
    primaryImageUrl: '/demo-products/01-paradise-sands-perfume.jpg',
    imageUrls: ['/demo-products/01-paradise-sands-perfume.jpg'],
    categorySlug: 'perfumes-oud',
    categoryNameAr: 'العطور والعود',
    inStock: true,
    updatedAt: '2026-12-22T00:00:00.000Z',
  },
];

describe('Shared SEO builders', () => {
  it('buildRobotsTxt includes AI crawler groups, sitemap, and never leaks admin paths', () => {
    const txt = buildRobotsTxt('https://paradise-opal.vercel.app/');
    assert.match(txt, /User-agent: \*/);
    assert.match(txt, /User-agent: Googlebot/);
    assert.match(txt, /User-agent: OAI-SearchBot/);
    assert.match(txt, /User-agent: PerplexityBot/);
    assert.match(txt, /Disallow: \/checkout/);
    assert.match(txt, /Disallow: \/cart/);
    assert.match(txt, /Sitemap: https:\/\/paradise-opal\.vercel\.app\/sitemap\.xml/);
    assert.doesNotMatch(txt, /cpan-/i);
  });

  it('buildSitemapXml escapes XML entities and includes image sitemap tags', () => {
    const xml = buildSitemapXml({
      origin: 'https://paradise-opal.vercel.app',
      categories: MOCK_CATEGORIES,
      products: [
        {
          ...MOCK_PRODUCTS[0],
          nameAr: 'عطر <فاخر> & مميز',
        },
      ],
      siteUpdatedAt: '2026-12-24T00:00:00.000Z',
    });
    assert.match(xml, /<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.match(xml, /https:\/\/paradise-opal\.vercel\.app\/category\/perfumes-oud/);
    assert.match(xml, /https:\/\/paradise-opal\.vercel\.app\/products\/paradise-sands-perfume/);
    assert.match(xml, /<image:loc>/);
    assert.match(xml, /&lt;فاخر&gt; &amp; مميز/);
    assert.doesNotMatch(xml, /cpan-/i);
  });

  it('buildLlmsTxt produces clean llmstxt.org markdown', () => {
    const md = buildLlmsTxt({
      origin: 'https://paradise-opal.vercel.app',
      settings: MOCK_SETTINGS,
      shippingZones: MOCK_ZONES,
      categories: MOCK_CATEGORIES,
      products: MOCK_PRODUCTS,
    });
    assert.match(md, /^# بارادايس \(Paradise\)/);
    assert.match(md, /^> /m);
    assert.match(md, /## Categories/);
    assert.match(md, /\[العطور والعود\]\(https:\/\/paradise-opal\.vercel\.app\/category\/perfumes-oud\)/);
    assert.match(md, /## Featured & Active Products/);
    assert.doesNotMatch(md, /cpan-/i);
  });

  it('buildJsonLdGraph generates valid 2026 Merchant Product schema without deprecated types', () => {
    const graph = buildJsonLdGraph({
      origin: 'https://paradise-opal.vercel.app',
      canonicalUrl: 'https://paradise-opal.vercel.app/products/paradise-sands-perfume',
      pageType: 'product',
      settings: MOCK_SETTINGS,
      shippingZones: MOCK_ZONES,
      product: MOCK_PRODUCTS[0],
    });
    const serialized = safeJsonLd(graph);
    assert.doesNotMatch(serialized, /"HowTo"/);
    assert.doesNotMatch(serialized, /"FAQPage"/);
    assert.match(serialized, /"OnlineStore"/);
    assert.match(serialized, /"SearchAction"/);
    assert.match(serialized, /"BreadcrumbList"/);
    assert.match(serialized, /"Product"/);
    assert.match(serialized, /"OfferShippingDetails"/);
    assert.match(serialized, /"MerchantReturnPolicy"/);
    assert.match(serialized, /"priceCurrency":"YER"/);
  });

  it('safeJsonLd prevents </script> injection', () => {
    const out = safeJsonLd({ name: '</script><script>alert(1)</script>' });
    assert.doesNotMatch(out, /<\/script>/i);
    assert.match(out, /\\u003c\/script\\u003e/);
  });

  it('isNoIndexRoute flags transactional routes and allows public storefront routes', () => {
    assert.equal(isNoIndexRoute('/cart'), true);
    assert.equal(isNoIndexRoute('/checkout'), true);
    assert.equal(isNoIndexRoute('/auth'), true);
    assert.equal(isNoIndexRoute('/activate-account'), true);
    assert.equal(isNoIndexRoute('/account/orders'), true);
    assert.equal(isNoIndexRoute('/orders/PRD-1/invoice'), true);
    assert.equal(isNoIndexRoute('/track-order'), true);
    assert.equal(isNoIndexRoute('/'), false);
    assert.equal(isNoIndexRoute('/products'), false);
    assert.equal(isNoIndexRoute('/category/perfumes-oud'), false);
    assert.equal(isNoIndexRoute('/products/paradise-sands-perfume'), false);
  });

  it('normalizeSeoTitle & normalizeSeoDescription keep ideal SERP lengths', () => {
    const title = normalizeSeoTitle(
      'بارادايس | Paradise — متجر العطور والأناقة والمنتجات المختارة في اليمن'
    );
    assert.ok(title.length <= 60, `Expected <= 60 chars, got ${title.length}: ${title}`);

    const desc = normalizeSeoDescription(
      [MOCK_SETTINGS.taglineAr, MOCK_SETTINGS.descriptionAr],
      'بارادايس'
    );
    assert.ok(desc.length >= 110 && desc.length <= 160, `Got length ${desc.length}: ${desc}`);
  });

  it('buildEdgeSsrShell emits exactly one H1 and semantic Arabic links without JS', () => {
    const html = buildEdgeSsrShell({
      origin: 'https://paradise-opal.vercel.app',
      pageType: 'home',
      settings: MOCK_SETTINGS,
      shippingZones: MOCK_ZONES,
      categories: MOCK_CATEGORIES,
      products: MOCK_PRODUCTS,
    });
    const h1Count = (html.match(/<h1\b/g) ?? []).length;
    assert.equal(h1Count, 1);
    assert.match(html, /href="\/category\/perfumes-oud"/);
    assert.match(html, /href="\/products\/paradise-sands-perfume"/);
    assert.match(html, /alt="عطر رمال بارادايس"/);
  });
});
