import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ShieldCheck,
  Truck,
  RefreshCw,
  Grid2x2,
  LayoutGrid,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMemo } from 'react';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, apiUrl, type BannerDTO, type CategoryDTO, type ProductListResponse } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { Hero3DFallback } from '../../components/three/Hero3DFallback';
import { ProductCard3D } from '../../components/store/ProductCard3D';
import type { Hero3DVariant } from '../../components/three/Hero3DScene';

const Hero3DScene = lazy(() => import('../../components/three/Hero3DScene'));

const GRID_STORAGE_KEY = 'paradise_product_grid_cols';
const SLIDE_INTERVAL_MS = 6000;

interface HeroSlide {
  id: string;
  variant: Hero3DVariant;
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  secondaryCta?: { text: string; link: string };
}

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
  const { settings, shippingZones, fmtYer } = useSiteConfig();
  const [gridCols, setGridCols] = useState<2 | 4>(readInitialGridCols);
  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mount3D, setMount3D] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Defer WebGL 3D Canvas until after initial paint so Hero3DFallback wins LCP quickly
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(() => setMount3D(true), { timeout: 600 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setMount3D(true), 120);
    return () => window.clearTimeout(timer);
  }, []);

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

  const heroSlides: HeroSlide[] = [
    {
      id: 'perfume',
      variant: 'perfume',
      badge: settings.heroBadgeAr || 'العطور والعود',
      title: settings.heroTitleAr || settings.storeNameAr,
      subtitle:
        settings.heroSubtitleAr ||
        settings.taglineAr ||
        'توليفات عطرية هادئة وتفاصيل فاخرة تصنع فرقاً في يومك.',
      ctaText: settings.heroCtaTextAr || 'تسوق الآن',
      ctaLink: settings.heroCtaLink || '/products',
      secondaryCta: { text: 'تتبع الطلب', link: '/track-order' },
    },
    {
      id: 'watch',
      variant: 'watch',
      badge: 'الأناقة والإكسسوارات',
      title: 'أناقة متزنة بتفاصيل زيتونية وذهبية',
      subtitle: 'ساعات كلاسيكية، نظارات مستقطبة، ومنتجات جلد طبيعي منتقاة بعناية.',
      ctaText: 'استكشف الأناقة',
      ctaLink: '/category/fashion-accessories',
    },
    {
      id: 'audio',
      variant: 'audio',
      badge: 'التقنية والصوتيات',
      title: 'صوت نقي بتصميم رملي هادئ',
      subtitle: 'سماعات عازلة للضوضاء ومكبرات صوت محمولة ترافقك طوال اليوم.',
      ctaText: 'تصفح التقنية',
      ctaLink: '/category/tech-audio',
    },
    {
      id: 'living',
      variant: 'living',
      badge: 'المنزل والضيافة',
      title: 'دفء الترافرتين وإضاءة تجمّل مساحتك',
      subtitle: 'فناجين سيراميك يدوية، شموع معطرة بالعود، ومصابيح لاسلكية دافئة.',
      ctaText: 'اكتشف المنزل',
      ctaLink: '/category/home-living',
    },
  ];

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused, heroSlides.length]);

  const currentSlide = heroSlides[activeSlide];

  const goNextSlide = () => setActiveSlide((prev) => (prev + 1) % heroSlides.length);
  const goPrevSlide = () => setActiveSlide((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);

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
    <div className="space-y-14 sm:space-y-20 pb-10 sm:pb-14">
      {/* ==================== 1. INTERACTIVE 3D CAROUSEL HERO ==================== */}
      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:pt-9">
        <div
          className="surface-plinth relative overflow-hidden rounded-[1.75rem] sm:rounded-[2.5rem] p-4 sm:p-10 lg:p-14"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(dx) > 55) {
              // RTL swipe: swiping right advances to next, left goes prev (or vice versa)
              if (dx > 0) goNextSlide();
              else goPrevSlide();
            }
          }}
        >
          <div className="grid grid-cols-1 items-center gap-3 sm:gap-6 lg:gap-12 lg:grid-cols-12">
            {/* Copy Side (Below 3D on mobile, Right on desktop) */}
            <div className="order-2 lg:order-1 lg:col-span-6 text-center lg:text-right min-h-[175px] sm:min-h-[240px] flex flex-col justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3 sm:space-y-5 lg:space-y-6"
                >
                  {currentSlide.badge && (
                    <div className="section-eyebrow justify-center lg:justify-start">
                      <span className="h-[2px] w-6 sm:w-7 rounded-full bg-olive" aria-hidden="true" />
                      <span>{currentSlide.badge}</span>
                    </div>
                  )}

                  <h1 className="text-2xl sm:text-5xl lg:text-[3.3rem] font-extrabold leading-[1.18] tracking-tight text-olive-deep">
                    {currentSlide.title}
                  </h1>

                  {currentSlide.subtitle && (
                    <p className="max-w-xl mx-auto lg:mx-0 text-sm sm:text-lg leading-relaxed text-ink-soft">
                      {currentSlide.subtitle}
                    </p>
                  )}

                  <div
                    className={`pt-1 sm:pt-2 gap-2.5 sm:gap-3 ${
                      currentSlide.secondaryCta
                        ? 'grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center lg:justify-start'
                        : 'flex items-center justify-center lg:justify-start'
                    }`}
                  >
                    <SmartCtaLink
                      href={currentSlide.ctaLink}
                      className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl px-5 sm:px-7 py-3 sm:py-3.5 text-sm sm:text-base btn-sun"
                    >
                      {currentSlide.ctaText}
                      <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
                    </SmartCtaLink>
                    {currentSlide.secondaryCta && (
                      <Link
                        to={currentSlide.secondaryCta.link}
                        className="inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl px-4 sm:px-6 py-3 sm:py-3.5 text-sm sm:text-base btn-outline-olive"
                      >
                        {currentSlide.secondaryCta.text}
                      </Link>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* 3D Interactive Scene Side (Top on mobile inside same box, Left on desktop) */}
            <div className="order-1 lg:order-2 lg:col-span-6 h-[225px] sm:h-[340px] lg:h-[490px]">
              {mount3D ? (
                <Suspense fallback={<Hero3DFallback variant={currentSlide.variant} />}>
                  <Hero3DScene variant={currentSlide.variant} />
                </Suspense>
              ) : (
                <Hero3DFallback variant={currentSlide.variant} />
              )}
            </div>
          </div>

          {/* Slide Navigation Controls (Pills + Arrows) */}
          <div className="mt-4 sm:mt-6 flex items-center justify-between gap-3 pt-3 border-t border-olive/10">
            <div className="flex items-center gap-1.5 sm:gap-2" role="tablist" aria-label="شرائح البانر الرئيسي">
              {heroSlides.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={slide.badge}
                    onClick={() => setActiveSlide(idx)}
                    className={`relative h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                      isActive ? 'w-10 sm:w-12 bg-olive/20' : 'w-2 bg-olive/25 hover:bg-olive/45'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        key={`${slide.id}-${paused ? 'p' : 'r'}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: paused ? 0.5 : 1 }}
                        transition={{ duration: paused ? 0.2 : SLIDE_INTERVAL_MS / 1000, ease: 'linear' }}
                        style={{ transformOrigin: 'right center' }}
                        className="absolute inset-0 rounded-full bg-olive"
                      />
                    )}
                  </button>
                );
              })}
              <span className="mr-2 hidden sm:inline text-[11px] font-bold text-ink-soft">
                {currentSlide.badge}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevSlide}
                aria-label="الشريحة السابقة"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-olive/18 bg-sand-white/90 text-olive-deep hover:border-olive hover:bg-sand-white cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="الشريحة التالية"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-olive/18 bg-sand-white/90 text-olive-deep hover:border-olive hover:bg-sand-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. CATEGORIES SHOWCASE GRID (Right After Hero) ==================== */}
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
                to={`/category/${cat.slug}`}
                className="group relative overflow-hidden rounded-[1.4rem] sm:rounded-[1.75rem] bg-sand-card border border-white/80 shadow-card hover:shadow-card-hover"
              >
                <div className="aspect-[4/5] w-full overflow-hidden bg-sand-light">
                  {cat.imageUrl && (
                    <img
                      src={apiUrl(cat.imageUrl)}
                      alt={cat.nameAr}
                      width={400}
                      height={500}
                      loading="lazy"
                      decoding="async"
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

      {/* ==================== 3. PRIMARY PROMO BANNER ==================== */}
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

      {/* ==================== 4. FEATURED PRODUCTS GRID ==================== */}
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

      {/* ==================== 5. SECONDARY BANNER (OLIVE EDITORIAL) ==================== */}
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

      {/* ==================== 6. VALUE PROPOSITION STRIP (RIGHT ABOVE FOOTER) ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-2">
        <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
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
    </div>
  );
}
