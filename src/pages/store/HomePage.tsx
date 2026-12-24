import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ShieldCheck, Truck, RefreshCw, Grid2x2, LayoutGrid } from 'lucide-react';
import { motion } from 'framer-motion';
import { apiFetch, apiUrl, type BannerDTO, type CategoryDTO, type ProductListResponse } from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { Hero3DFallback } from '../../components/three/Hero3DFallback';
import { ProductCard3D } from '../../components/store/ProductCard3D';

const Hero3DScene = lazy(() => import('../../components/three/Hero3DScene'));

const GRID_STORAGE_KEY = 'paradise_product_grid_cols';

function readInitialGridCols(): 2 | 4 {
  try {
    return window.localStorage.getItem(GRID_STORAGE_KEY) === '4' ? 4 : 2;
  } catch {
    return 2;
  }
}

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
  const { settings, fmtYer } = useSiteConfig();
  const [gridCols, setGridCols] = useState<2 | 4>(readInitialGridCols);

  const handleGridColsChange = (cols: 2 | 4) => {
    setGridCols(cols);
    try {
      window.localStorage.setItem(GRID_STORAGE_KEY, String(cols));
    } catch {
      // ignore storage errors
    }
  };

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

  const banners = bannersData?.banners ?? [];
  const categories = categoriesData?.categories ?? [];
  const featured = featuredData?.products ?? [];

  return (
    <div className="space-y-16 sm:space-y-24 pb-12">
      {/* ==================== 3D STUDIO HERO ==================== */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:pt-10">
        <div className="surface-plinth relative overflow-hidden rounded-[1.75rem] sm:rounded-[2.5rem] p-4 sm:p-10 lg:p-14">
          <div className="grid grid-cols-1 items-center gap-3 sm:gap-6 lg:gap-12 lg:grid-cols-12">
            {/* RTL Copy Side (Below 3D on mobile, Right on desktop) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="order-2 lg:order-1 lg:col-span-6 space-y-3 sm:space-y-5 lg:space-y-6 text-center lg:text-right"
            >
              {settings.heroBadgeAr && (
                <div className="section-eyebrow justify-center lg:justify-start">
                  <span className="h-[2px] w-6 sm:w-7 rounded-full bg-olive" aria-hidden="true" />
                  <span>{settings.heroBadgeAr}</span>
                </div>
              )}

              <h1 className="text-2xl sm:text-5xl lg:text-[3.4rem] font-extrabold leading-[1.18] tracking-tight text-olive-deep">
                {settings.heroTitleAr || settings.storeNameAr}
              </h1>

              {(settings.heroSubtitleAr || settings.taglineAr) && (
                <p className="max-w-xl mx-auto lg:mx-0 text-sm sm:text-lg leading-relaxed text-ink-soft">
                  {settings.heroSubtitleAr || settings.taglineAr}
                </p>
              )}

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center lg:justify-start gap-2.5 sm:gap-3 pt-1 sm:pt-2">
                <SmartCtaLink
                  href={settings.heroCtaLink}
                  className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl px-4 sm:px-7 py-3 sm:py-3.5 text-sm sm:text-base btn-sun"
                >
                  {settings.heroCtaTextAr || 'تسوق الآن'}
                  <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                </SmartCtaLink>
                <Link
                  to="/track-order"
                  className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl px-4 sm:px-6 py-3 sm:py-3.5 text-sm sm:text-base btn-outline-olive"
                >
                  تتبع الطلب
                </Link>
              </div>
            </motion.div>

            {/* 3D Interactive Scene Side (Top on mobile inside the same box, Left on desktop) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
              className="order-1 lg:order-2 lg:col-span-6 h-[220px] sm:h-[340px] lg:h-[490px]"
            >
              <Suspense fallback={<Hero3DFallback />}>
                <Hero3DScene />
              </Suspense>
            </motion.div>
          </div>
        </div>

        {/* ==================== VALUE PROPOSITION BENTO STRIP ==================== */}
        <div className="mt-5 sm:mt-6 grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
          <div className="surface-glass rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive text-sun shadow-xs">
              <Truck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-olive-deep">توصيل سريع وموثوق</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft tabular-nums">
                {settings.freeShippingThresholdYer
                  ? `شحن مجاني للطلبات التي تتجاوز ${fmtYer(settings.freeShippingThresholdYer)}`
                  : 'توصيل منظم إلى مختلف المدن والمناطق'}
              </p>
            </div>
          </div>

          <div className="surface-glass rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive text-sun shadow-xs">
              <RefreshCw className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-olive-deep">شفافية كاملة في التسعير</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft tabular-nums">
                {settings.showSarEquivalent
                  ? `سعر الصرف المعتمد: 1 ${settings.secondaryCurrencyLabel} = ${settings.exchangeRateYerPerSar} ${settings.primaryCurrencyLabel}`
                  : `أسعار واضحة ومحدّثة بعملة ${settings.primaryCurrencyLabel}`}
              </p>
            </div>
          </div>

          <div className="surface-glass rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-olive text-sun shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-olive-deep">دفع موثّق ومتابعة فورية</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                مراجعة دقيقة لإيصالات التحويل وتحديث مباشر لحالة طلبك خطوة بخطوة
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== CATEGORIES SHOWCASE GRID ==================== */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8">
            <div className="space-y-1">
              <span className="section-eyebrow">تصفح حسب الفئة</span>
              <h2 className="section-title text-2xl sm:text-3xl">الأقسام</h2>
            </div>
            <Link
              to="/products"
              className="text-sm font-bold text-olive hover:text-olive-deep inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 hover:bg-sand-white/60"
            >
              عرض الكل
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-4 lg:gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${cat.slug}`}
                className="group relative overflow-hidden rounded-[1.4rem] sm:rounded-[1.75rem] bg-sand-card border border-white/80 shadow-card hover:shadow-card-hover"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-sand-light">
                  {cat.imageUrl && (
                    <img
                      src={apiUrl(cat.imageUrl)}
                      alt={cat.nameAr}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-olive-deep/92 via-olive-deep/48 to-transparent p-4 sm:p-5 pt-12 sm:pt-16 text-right">
                  <div className="flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-lg font-bold text-sand-white leading-snug truncate">
                        {cat.nameAr}
                      </h3>
                      {typeof cat.productCount === 'number' && (
                        <span className="mt-1 inline-block text-[11px] sm:text-xs font-semibold text-sun tabular-nums">
                          {cat.productCount} منتج
                        </span>
                      )}
                    </div>
                    <span className="hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand-white/15 text-sand-white backdrop-blur-sm transition-transform duration-300 group-hover:-translate-x-1 group-hover:bg-sun group-hover:text-ink-deep">
                      <ArrowLeft className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== PRIMARY PROMO BANNER ==================== */}
      {banners[0] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] shadow-studio border border-white/70 min-h-[300px] sm:min-h-[380px] flex items-center">
            <img
              src={apiUrl(banners[0].imageUrl)}
              alt={banners[0].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-sand-card/88 sm:bg-transparent sm:bg-gradient-to-l sm:from-sand-card/96 sm:via-sand-card/78 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 lg:p-14 space-y-4">
              {banners[0].badgeAr && (
                <span className="inline-block rounded-full bg-olive px-3.5 py-1 text-xs font-bold text-sun shadow-xs">
                  {banners[0].badgeAr}
                </span>
              )}
              <h2 className="text-2xl sm:text-4xl font-extrabold text-olive-deep leading-tight">
                {banners[0].titleAr}
              </h2>
              {banners[0].subtitleAr && (
                <p className="text-sm sm:text-base text-ink-soft leading-relaxed">{banners[0].subtitleAr}</p>
              )}
              <div className="pt-1">
                <SmartCtaLink
                  href={banners[0].ctaLink}
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun"
                >
                  {banners[0].ctaTextAr || 'اكتشف الآن'}
                  <ArrowLeft className="h-4 w-4" />
                </SmartCtaLink>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== FEATURED PRODUCTS GRID ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6 sm:mb-8">
          <div className="space-y-1">
            <span className="section-eyebrow">مختارات بعناية</span>
            <h2 className="section-title text-2xl sm:text-3xl">المنتجات المميزة</h2>
          </div>

          <div className="flex items-center gap-3">
            <div
              role="group"
              aria-label="تخطيط شبكة المنتجات المميزة"
              className="hidden md:inline-flex items-center rounded-xl bg-sand-white/90 border border-olive/18 p-1 shadow-xs"
            >
              <button
                type="button"
                onClick={() => handleGridColsChange(2)}
                aria-pressed={gridCols === 2}
                title="شبكة ×2"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  gridCols === 2
                    ? 'bg-olive text-sand-white shadow-xs'
                    : 'text-olive-deep hover:bg-olive/10'
                }`}
              >
                <Grid2x2 className="h-3.5 w-3.5" />
                <span className="tabular-nums">×2</span>
              </button>
              <button
                type="button"
                onClick={() => handleGridColsChange(4)}
                aria-pressed={gridCols === 4}
                title="شبكة ×4"
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                  gridCols === 4
                    ? 'bg-olive text-sand-white shadow-xs'
                    : 'text-olive-deep hover:bg-olive/10'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="tabular-nums">×4</span>
              </button>
            </div>
            <Link
              to="/products"
              className="text-sm font-bold text-olive hover:text-olive-deep inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 hover:bg-sand-white/60"
            >
              عرض الكل
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {loadingFeatured ? (
          <div
            className={
              gridCols === 4
                ? 'grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4'
                : 'grid grid-cols-2 gap-3.5 sm:gap-5 lg:gap-6'
            }
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-[1.25rem] sm:rounded-[1.5rem] bg-sand-white border border-white/70 shadow-card"
              >
                <div className="aspect-square w-full skeleton-shimmer" />
                <div className="p-3 sm:p-4 space-y-2.5">
                  <div className="h-3 w-1/3 rounded-full skeleton-shimmer" />
                  <div className="h-4 w-4/5 rounded-full skeleton-shimmer" />
                  <div className="h-5 w-1/2 rounded-full skeleton-shimmer mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-[1.75rem] surface-glass p-12 text-center text-ink-soft">
            لا توجد منتجات مميزة حالياً.
          </div>
        ) : (
          <div
            className={
              gridCols === 4
                ? 'grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4'
                : 'grid grid-cols-2 gap-3.5 sm:gap-5 lg:gap-6'
            }
          >
            {featured.map((product) => (
              <ProductCard3D key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* ==================== SECONDARY BANNER (OLIVE EDITORIAL) ==================== */}
      {banners[1] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[2rem] shadow-studio border border-white/25 min-h-[290px] sm:min-h-[360px] flex items-center bg-olive-deep">
            <img
              src={apiUrl(banners[1].imageUrl)}
              alt={banners[1].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-olive-deep/82 sm:bg-transparent sm:bg-gradient-to-l sm:from-olive-deep/94 sm:via-olive-deep/68 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 lg:p-14 space-y-4">
              {banners[1].badgeAr && (
                <span className="inline-block rounded-full bg-sun px-3.5 py-1 text-xs font-bold text-ink-deep shadow-xs">
                  {banners[1].badgeAr}
                </span>
              )}
              <h2 className="text-2xl sm:text-4xl font-extrabold text-sand-white leading-tight">
                {banners[1].titleAr}
              </h2>
              {banners[1].subtitleAr && (
                <p className="text-sm sm:text-base text-sand-light/90 leading-relaxed">{banners[1].subtitleAr}</p>
              )}
              <div className="pt-1">
                <SmartCtaLink
                  href={banners[1].ctaLink}
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun"
                >
                  {banners[1].ctaTextAr || 'اكتشف الآن'}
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
