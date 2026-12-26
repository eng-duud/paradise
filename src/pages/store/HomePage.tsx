import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, apiUrl, type BannerDTO, type CategoryDTO, type ProductListResponse } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { ProductCard3D } from '../../components/store/ProductCard3D';

function isExternalHttpUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function SmartCtaLink({
  href,
  className,
  children,
}: {
  href?: string | null;
  className: string;
  children: React.ReactNode;
}) {
  const target = href?.trim() || '/products';
  if (isExternalHttpUrl(target)) {
    return (
      <a href={target} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={target} className={className}>
      {children}
    </Link>
  );
}

export function HomePage() {
  const { settings, shippingZones } = useSiteConfig();

  const homeSeoTitle = normalizeSeoTitle(
    settings.seoTitle || `${settings.storeNameAr} | ${settings.storeNameEn}`
  );
  const homeSeoDesc = normalizeSeoDescription(
    [
      settings.seoDescription,
      settings.descriptionAr,
      settings.taglineAr,
      shippingZones.length > 0
        ? `توصيل سريع إلى ${shippingZones.slice(0, 4).map((z) => z.nameAr).join('، ')} وجميع محافظات اليمن.`
        : null,
    ],
    `${settings.storeNameAr} (${settings.storeNameEn})`
  );
  const homeJsonLd = useMemo(
    () =>
      buildJsonLdGraph({
        origin: typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app',
        canonicalUrl: `${typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app'}/`,
        pageType: 'home',
        settings,
        shippingZones,
      }),
    [settings, shippingZones]
  );

  usePageSeo({
    title: homeSeoTitle,
    description: homeSeoDesc,
    canonicalPath: '/',
    ogType: 'website',
    ogImage: settings.ogImageUrl || settings.logoUrl,
    ogImageAlt: settings.storeNameAr,
    jsonLd: homeJsonLd,
  });

  const { data: bannersData } = useQuery<{ banners: BannerDTO[] }>({
    queryKey: ['banners'],
    queryFn: () => apiFetch('/api/banners'),
  });

  const { data: categoriesData } = useQuery<{ categories: CategoryDTO[] }>({
    queryKey: ['categories'],
    queryFn: () => apiFetch('/api/categories'),
  });

  const { data: featuredData, isLoading: loadingFeatured } = useQuery<ProductListResponse>({
    queryKey: ['products-featured'],
    queryFn: () => apiFetch('/api/products?featured=true&limit=8'),
  });

  const primaryBanner = bannersData?.banners?.[0] ?? null;
  const categories = categoriesData?.categories ?? [];
  const featured = featuredData?.products ?? [];

  return (
    <div className="space-y-12 sm:space-y-16 pb-10 sm:pb-14">
      {/* ==================== 1. COMPACT EDITORIAL HEADER + QUICK CATEGORIES ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-10 pb-1 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-olive-deep tracking-tight leading-tight">
              {settings.heroTitleAr || settings.storeNameAr}
            </h1>
            {(settings.heroSubtitleAr || settings.taglineAr) && (
              <p className="text-sm sm:text-base text-ink-soft leading-relaxed">
                {settings.heroSubtitleAr || settings.taglineAr}
              </p>
            )}
          </div>

          <SmartCtaLink
            href={settings.heroCtaLink}
            className="inline-flex w-fit items-center gap-2 rounded-xl px-5 py-2.5 text-sm btn-olive shrink-0"
          >
            {settings.heroCtaTextAr || 'تسوق الآن'}
            <ArrowLeft className="h-4 w-4" />
          </SmartCtaLink>
        </div>

        {categories.length > 0 && (
          <nav
            aria-label="تصفية سريعة حسب القسم"
            className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <Link
              to="/products"
              className="shrink-0 whitespace-nowrap rounded-full bg-olive px-4 py-1.5 text-xs font-semibold text-sand-white"
            >
              الكل
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-olive/15 bg-white px-4 py-1.5 text-xs font-medium text-olive-deep hover:border-olive/45 hover:bg-sand-frame/60 transition-colors"
              >
                {cat.nameAr}
              </Link>
            ))}
          </nav>
        )}
      </section>

      {/* ==================== 2. FEATURED PRODUCTS GRID (ABOVE THE FOLD) ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 mb-5 sm:mb-6">
          <h2 className="text-lg sm:text-2xl font-bold text-olive-deep">المنتجات المميزة</h2>
          <Link
            to="/products"
            className="text-sm font-medium text-olive hover:text-olive-deep inline-flex items-center gap-1 transition-colors"
          >
            عرض الكل
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>

        {loadingFeatured ? (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="aspect-square w-full rounded-2xl skeleton-shimmer" />
                <div className="space-y-2">
                  <div className="h-4 w-4/5 rounded-full skeleton-shimmer" />
                  <div className="h-4 w-2/5 rounded-full skeleton-shimmer" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="surface-clean rounded-2xl p-10 text-center text-sm text-ink-soft">
            لا توجد منتجات مميزة حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard3D key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* ==================== 3. CLEAN CATEGORIES GRID ==================== */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-baseline justify-between gap-4 mb-5 sm:mb-6">
            <h2 className="text-lg sm:text-2xl font-bold text-olive-deep">الأقسام</h2>
          </div>

          <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:gap-x-5 md:grid-cols-4">
            {categories.map((cat) => (
              <Link key={cat.id} to={`/category/${cat.slug}`} className="group block min-w-0">
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-sand-frame">
                  {cat.imageUrl && (
                    <img
                      src={apiUrl(cat.imageUrl)}
                      alt={cat.nameAr}
                      width={400}
                      height={300}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div className="pt-2.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-olive-deep truncate group-hover:text-olive transition-colors">
                    {cat.nameAr}
                  </h3>
                  {typeof cat.productCount === 'number' && (
                    <span className="shrink-0 text-xs text-ink-soft/70 tabular-nums">
                      {cat.productCount}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== 4. OPTIONAL UNDERSTATED BANNER ==================== */}
      {primaryBanner && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-olive/10 min-h-[220px] sm:min-h-[280px] flex items-center">
            <img
              src={apiUrl(primaryBanner.imageUrl)}
              alt={primaryBanner.titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-sand-white/85 sm:bg-transparent sm:bg-gradient-to-l sm:from-sand-white/95 sm:via-sand-white/75 sm:to-transparent" />
            <div className="relative z-10 max-w-lg p-6 sm:p-10 space-y-3">
              <h2 className="text-xl sm:text-3xl font-extrabold text-olive-deep leading-tight">
                {primaryBanner.titleAr}
              </h2>
              {primaryBanner.subtitleAr && (
                <p className="text-sm text-ink-soft leading-relaxed">{primaryBanner.subtitleAr}</p>
              )}
              <div className="pt-1">
                <SmartCtaLink
                  href={primaryBanner.ctaLink}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm btn-olive"
                >
                  {primaryBanner.ctaTextAr || 'اكتشف الآن'}
                  <ArrowLeft className="h-4 w-4" />
                </SmartCtaLink>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
