import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import {
  apiFetch,
  apiUrl,
  type BannerDTO,
  type CategoryDTO,
  type ProductDTO,
  type ProductListResponse,
} from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { Hero3DFallback } from '../../components/three/Hero3DFallback';
import { ProductCard3D } from '../../components/store/ProductCard3D';
import type { Hero3DVariant } from '../../components/three/Hero3DScene';

const Hero3DScene = lazy(() => import('../../components/three/Hero3DScene'));

const SLIDE_INTERVAL_MS = 7000;

interface FlagshipSlideConfig {
  id: string;
  slug: string;
  variant: Hero3DVariant;
  tabLabel: string;
  fallbackTitle: string;
  fallbackSubtitle: string;
}

const FLAGSHIP_SLIDES: FlagshipSlideConfig[] = [
  {
    id: 'perfume',
    slug: 'paradise-sands-edp',
    variant: 'perfume',
    tabLabel: 'عطر بارادايس',
    fallbackTitle: 'عطر بارادايس ساندز',
    fallbackSubtitle: 'قارورة زجاج مصنفر بغطاء حجر اليشم الزيتوني — أو دو برفيوم.',
  },
  {
    id: 'watch',
    slug: 'paradise-classic-olive-watch',
    variant: 'watch',
    tabLabel: 'ساعة كلاسيك',
    fallbackTitle: 'ساعة بارادايس كلاسيك — ميناء زيتوني',
    fallbackSubtitle: 'ميناء زيتوني بتأثير أشعة الشمس وهيكل ذهبي مع سوار جلد طبيعي.',
  },
  {
    id: 'audio',
    slug: 'sand-wireless-anc-headphones',
    variant: 'audio',
    tabLabel: 'سماعة ANC',
    fallbackTitle: 'سماعة لاسلكية عازلة للضوضاء ANC',
    fallbackSubtitle: 'تصميم رملي هادئ بمفاصل ذهبية مصقولة ووسائد ناعمة.',
  },
  {
    id: 'living',
    slug: 'travertine-oud-vanilla-candle',
    variant: 'living',
    tabLabel: 'شمعة الترافرتين',
    fallbackTitle: 'شمعة عود وفانيليا في وعاء ترافرتين',
    fallbackSubtitle: 'وعاء حجر ترافرتين مخدّد يدوياً مع غطاء نحاسي مصقول.',
  },
];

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
  const { settings, shippingZones, fmtYer, fmtSar } = useSiteConfig();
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

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FLAGSHIP_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const goNextSlide = () => setActiveSlide((prev) => (prev + 1) % FLAGSHIP_SLIDES.length);
  const goPrevSlide = () =>
    setActiveSlide((prev) => (prev - 1 + FLAGSHIP_SLIDES.length) % FLAGSHIP_SLIDES.length);

  const { data: bannersData } = useQuery<{ banners: BannerDTO[] }>({
    queryKey: ['banners'],
    queryFn: () => apiFetch('/api/banners'),
  });

  const { data: categoriesData } = useQuery<{ categories: CategoryDTO[] }>({
    queryKey: ['categories'],
    queryFn: () => apiFetch('/api/categories'),
  });

  const { data: catalogData } = useQuery<ProductListResponse>({
    queryKey: ['products-hero-lookup'],
    queryFn: () => apiFetch('/api/products?limit=24'),
  });

  const { data: featuredData, isLoading: loadingFeatured } = useQuery<ProductListResponse>({
    queryKey: ['products-featured'],
    queryFn: () => apiFetch('/api/products?featured=true&limit=8'),
  });

  const productBySlug = useMemo(() => {
    const map = new Map<string, ProductDTO>();
    for (const p of catalogData?.products ?? []) map.set(p.slug, p);
    for (const p of featuredData?.products ?? []) {
      if (!map.has(p.slug)) map.set(p.slug, p);
    }
    return map;
  }, [catalogData?.products, featuredData?.products]);

  const activeConfig = FLAGSHIP_SLIDES[activeSlide];
  const activeProduct = productBySlug.get(activeConfig.slug) ?? null;

  const slideTitle =
    activeProduct?.nameAr ||
    (activeSlide === 0 && settings.heroTitleAr ? settings.heroTitleAr : activeConfig.fallbackTitle);
  const slideSubtitle =
    activeProduct?.shortDescriptionAr ||
    (activeSlide === 0 && settings.taglineAr ? settings.taglineAr : activeConfig.fallbackSubtitle);
  const slideHref = `/products/${activeConfig.slug}`;

  const banners = bannersData?.banners ?? [];
  const categories = categoriesData?.categories ?? [];
  const featured = featuredData?.products ?? [];

  return (
    <div className="pb-12 sm:pb-16">
      {/* ==================== 1. ULTRA-COMPACT PURE-STUDIO 3D HERO ==================== */}
      <section
        className="w-full bg-sand-frame/75 border-b border-olive/10 overflow-hidden"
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
            if (dx > 0) goNextSlide();
            else goPrevSlide();
          }
        }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-3.5 pb-3 sm:pt-5 sm:pb-4 lg:py-4">
          <div className="grid grid-cols-1 items-center gap-3 lg:gap-8 lg:grid-cols-12">
            {/* Product Copy + Live Price + Single CTA (Right on Desktop, Below 3D on Mobile) */}
            <div className="order-2 lg:order-1 lg:col-span-6 text-center lg:text-right min-h-[126px] sm:min-h-[146px] flex flex-col justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeConfig.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-2 sm:space-y-2.5"
                >
                  <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.2rem] font-bold leading-snug tracking-tight text-olive-deep">
                    {slideTitle}
                  </h1>

                  {slideSubtitle && (
                    <p className="max-w-lg mx-auto lg:mx-0 text-xs sm:text-sm leading-relaxed text-ink-soft line-clamp-2">
                      {slideSubtitle}
                    </p>
                  )}

                  <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-4">
                    {activeProduct && (
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="text-lg sm:text-xl font-bold text-olive-deep">
                          {fmtYer(activeProduct.priceYer)}
                        </span>
                        {settings.showSarEquivalent && (
                          <span className="text-xs text-ink-soft/75">
                            ≈ {fmtSar(activeProduct.priceSar)}
                          </span>
                        )}
                      </div>
                    )}

                    <Link
                      to={slideHref}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm btn-sun"
                    >
                      عرض المنتج
                      <ArrowLeft className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Pure Studio 3D Digital Twin Stage (Left on Desktop, Top on Mobile) */}
            <div className="order-1 lg:order-2 lg:col-span-6 h-[185px] sm:h-[225px] lg:h-[250px]">
              {mount3D ? (
                <Suspense fallback={<Hero3DFallback variant={activeConfig.variant} />}>
                  <Hero3DScene variant={activeConfig.variant} />
                </Suspense>
              ) : (
                <Hero3DFallback variant={activeConfig.variant} />
              )}
            </div>
          </div>

          {/* Slim 4-Product Switcher Bar */}
          <div className="mt-2.5 pt-2.5 flex items-center justify-between gap-4 border-t border-olive/10">
            <div
              className="flex items-center gap-4 sm:gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="المنتجات ثلاثية الأبعاد"
            >
              {FLAGSHIP_SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveSlide(idx)}
                    className={`relative shrink-0 pb-1.5 font-heading text-xs transition-colors cursor-pointer ${
                      isActive
                        ? 'font-bold text-olive-deep'
                        : 'font-medium text-ink-soft/70 hover:text-olive-deep'
                    }`}
                  >
                    <span>{slide.tabLabel}</span>
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-olive/12 rounded-full overflow-hidden">
                      {isActive && (
                        <motion.span
                          key={`${slide.id}-${paused ? 'p' : 'r'}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: paused ? 0.5 : 1 }}
                          transition={{
                            duration: paused ? 0.2 : SLIDE_INTERVAL_MS / 1000,
                            ease: 'linear',
                          }}
                          style={{ transformOrigin: 'right center' }}
                          className="block h-full w-full bg-olive"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={goPrevSlide}
                aria-label="المنتج السابق"
                className="flex h-7 w-7 items-center justify-center rounded-full text-olive-deep hover:bg-olive/8 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="المنتج التالي"
                className="flex h-7 w-7 items-center justify-center rounded-full text-olive-deep hover:bg-olive/8 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. CATEGORIES (IMMEDIATELY ABOVE THE FOLD) ==================== */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-5 sm:pt-6">
          <div className="flex items-baseline justify-between gap-4 mb-3.5 sm:mb-4">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-olive-deep">الأقسام</h2>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-medium text-olive hover:text-olive-deep inline-flex items-center gap-1 transition-colors"
            >
              عرض الكل
              <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group relative block overflow-hidden rounded-2xl bg-sand-frame"
              >
                <div className="h-[120px] sm:h-[150px] lg:h-[175px] w-full overflow-hidden">
                  {cat.imageUrl && (
                    <img
                      src={apiUrl(cat.imageUrl)}
                      alt={cat.nameAr}
                      width={400}
                      height={220}
                      loading="eager"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-olive-deep/85 via-olive-deep/35 to-transparent flex flex-col justify-end p-3 sm:p-4 text-right">
                  <h3 className="font-display text-sm sm:text-lg font-bold text-sand-white leading-snug truncate">
                    {cat.nameAr}
                  </h3>
                  {typeof cat.productCount === 'number' && (
                    <span className="text-[11px] text-sand-light/80 tabular-nums">
                      {cat.productCount} منتج
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== 3. FEATURED PRODUCTS GRID ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 sm:pt-14">
        <div className="flex items-baseline justify-between gap-4 mb-5 sm:mb-6">
          <h2 className="font-display text-xl sm:text-3xl font-bold text-olive-deep">المنتجات المميزة</h2>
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

      {/* ==================== 4. PRIMARY EDITORIAL BANNER ==================== */}
      {banners[0] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-10 sm:pt-14">
          <div className="relative overflow-hidden rounded-2xl border border-olive/10 min-h-[240px] sm:min-h-[320px] flex items-center bg-sand-frame">
            <img
              src={apiUrl(banners[0].imageUrl)}
              alt={banners[0].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-sand-white/86 sm:bg-transparent sm:bg-gradient-to-l sm:from-sand-white/95 sm:via-sand-white/75 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 space-y-3">
              {banners[0].badgeAr && (
                <p className="font-heading text-xs font-medium text-olive">{banners[0].badgeAr}</p>
              )}
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-olive-deep leading-tight">
                {banners[0].titleAr}
              </h2>
              {banners[0].subtitleAr && (
                <p className="text-sm sm:text-base text-ink-soft leading-relaxed">
                  {banners[0].subtitleAr}
                </p>
              )}
              <div className="pt-1.5">
                <SmartCtaLink
                  href={banners[0].ctaLink}
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-sun"
                >
                  {banners[0].ctaTextAr || 'اكتشف الآن'}
                  <ArrowLeft className="h-4 w-4" />
                </SmartCtaLink>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ==================== 5. SECONDARY EDITORIAL BANNER (DEEP OLIVE) ==================== */}
      {banners[1] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 sm:pt-10">
          <div className="relative overflow-hidden rounded-2xl min-h-[240px] sm:min-h-[300px] flex items-center bg-olive-deep">
            <img
              src={apiUrl(banners[1].imageUrl)}
              alt={banners[1].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-olive-deep/80 sm:bg-transparent sm:bg-gradient-to-l sm:from-olive-deep/92 sm:via-olive-deep/65 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 space-y-3">
              {banners[1].badgeAr && (
                <p className="font-heading text-xs font-medium text-sand-light/80">{banners[1].badgeAr}</p>
              )}
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-sand-white leading-tight">
                {banners[1].titleAr}
              </h2>
              {banners[1].subtitleAr && (
                <p className="text-sm sm:text-base text-sand-light/85 leading-relaxed">
                  {banners[1].subtitleAr}
                </p>
              )}
              <div className="pt-1.5">
                <SmartCtaLink
                  href={banners[1].ctaLink}
                  className="inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-sun"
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
