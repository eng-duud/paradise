import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, apiUrl, type BannerDTO, type CategoryDTO, type ProductListResponse } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { Hero3DFallback } from '../../components/three/Hero3DFallback';
import { ProductCard3D } from '../../components/store/ProductCard3D';
import type { Hero3DVariant } from '../../components/three/Hero3DScene';

const Hero3DScene = lazy(() => import('../../components/three/Hero3DScene'));

const SLIDE_INTERVAL_MS = 6500;

interface HeroSlide {
  id: string;
  variant: Hero3DVariant;
  chapter: string;
  title: string;
  subtitle: string;
  ctaText: string;
  ctaLink: string;
  secondaryLink: { text: string; link: string };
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
  const { settings, shippingZones } = useSiteConfig();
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
      chapter: settings.heroBadgeAr || 'العطور والعود',
      title: settings.heroTitleAr || settings.storeNameAr,
      subtitle:
        settings.heroSubtitleAr ||
        settings.taglineAr ||
        'توليفات عطرية هادئة وتفاصيل فاخرة تصنع فرقاً في يومك.',
      ctaText: settings.heroCtaTextAr || 'تسوق الآن',
      ctaLink: settings.heroCtaLink || '/products',
      secondaryLink: { text: 'تتبع الطلب', link: '/track-order' },
    },
    {
      id: 'watch',
      variant: 'watch',
      chapter: 'الأناقة',
      title: 'أناقة متزنة بتفاصيل زيتونية وذهبية',
      subtitle: 'ساعات كلاسيكية، نظارات مستقطبة، ومنتجات جلد طبيعي منتقاة بعناية.',
      ctaText: 'استكشف الأناقة',
      ctaLink: '/category/fashion-accessories',
      secondaryLink: { text: 'تصفح الكل', link: '/products' },
    },
    {
      id: 'audio',
      variant: 'audio',
      chapter: 'الصوتيات',
      title: 'صوت نقي بتصميم رملي هادئ',
      subtitle: 'سماعات عازلة للضوضاء ومكبرات صوت محمولة ترافقك طوال اليوم.',
      ctaText: 'تصفح التقنية',
      ctaLink: '/category/tech-audio',
      secondaryLink: { text: 'تصفح الكل', link: '/products' },
    },
    {
      id: 'living',
      variant: 'living',
      chapter: 'المنزل',
      title: 'دفء الترافرتين وإضاءة تجمّل مساحتك',
      subtitle: 'فناجين سيراميك يدوية، شموع معطرة بالعود، ومصابيح لاسلكية دافئة.',
      ctaText: 'اكتشف المنزل',
      ctaLink: '/category/home-living',
      secondaryLink: { text: 'تصفح الكل', link: '/products' },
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
    <div className="space-y-14 sm:space-y-20 pb-12 sm:pb-16">
      {/* ==================== 1. FULL-WIDTH ARCHITECTURAL 3D HERO ==================== */}
      <section
        className="w-full bg-sand-frame/80 border-b border-olive/10 overflow-hidden"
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
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 pb-5 sm:pt-10 sm:pb-7 lg:pt-12 lg:pb-8">
          <div className="grid grid-cols-1 items-center gap-4 sm:gap-8 lg:gap-12 lg:grid-cols-12">
            {/* Editorial Copy (Right on Desktop, Below 3D on Mobile) */}
            <div className="order-2 lg:order-1 lg:col-span-6 text-center lg:text-right min-h-[168px] sm:min-h-[220px] flex flex-col justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentSlide.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3.5 sm:space-y-5"
                >
                  <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.22] tracking-tight text-olive-deep">
                    {currentSlide.title}
                  </h1>

                  {currentSlide.subtitle && (
                    <p className="max-w-lg mx-auto lg:mx-0 text-sm sm:text-base lg:text-[17px] leading-relaxed text-ink-soft">
                      {currentSlide.subtitle}
                    </p>
                  )}

                  <div className="pt-1 flex flex-wrap items-center justify-center lg:justify-start gap-4 sm:gap-5">
                    <SmartCtaLink
                      href={currentSlide.ctaLink}
                      className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm sm:text-base btn-sun"
                    >
                      {currentSlide.ctaText}
                      <ArrowLeft className="h-4 w-4" />
                    </SmartCtaLink>
                    <Link
                      to={currentSlide.secondaryLink.link}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-olive-deep hover:text-olive transition-colors"
                    >
                      <span>{currentSlide.secondaryLink.text}</span>
                      <ArrowLeft className="h-4 w-4" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Interactive 3D Sculpture Stage (Left on Desktop, Top on Mobile) */}
            <div className="order-1 lg:order-2 lg:col-span-6 h-[240px] sm:h-[340px] lg:h-[460px]">
              {mount3D ? (
                <Suspense fallback={<Hero3DFallback variant={currentSlide.variant} />}>
                  <Hero3DScene variant={currentSlide.variant} />
                </Suspense>
              ) : (
                <Hero3DFallback variant={currentSlide.variant} />
              )}
            </div>
          </div>

          {/* Editorial Chapter Navigation Bar */}
          <div className="mt-5 sm:mt-8 flex items-center justify-between gap-4 border-t border-olive/10 pt-3.5 sm:pt-4">
            <div
              className="flex items-center gap-4 sm:gap-7 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              role="tablist"
              aria-label="أقسام العرض الرئيسي"
            >
              {heroSlides.map((slide, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveSlide(idx)}
                    className={`relative shrink-0 pb-2 font-heading text-xs sm:text-sm transition-colors cursor-pointer ${
                      isActive
                        ? 'font-bold text-olive-deep'
                        : 'font-medium text-ink-soft/75 hover:text-olive-deep'
                    }`}
                  >
                    <span>{slide.chapter}</span>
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
                aria-label="الشريحة السابقة"
                className="flex h-8 w-8 items-center justify-center rounded-full text-olive-deep hover:bg-olive/8 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="الشريحة التالية"
                className="flex h-8 w-8 items-center justify-center rounded-full text-olive-deep hover:bg-olive/8 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== 2. FEATURED PRODUCTS GRID ==================== */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-baseline justify-between gap-4 mb-6 sm:mb-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-olive-deep">المنتجات المميزة</h2>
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

      {/* ==================== 3. EDITORIAL CATEGORIES SHOWCASE ==================== */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex items-baseline justify-between gap-4 mb-6 sm:mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-olive-deep">الأقسام</h2>
            <Link
              to="/products"
              className="text-sm font-medium text-olive hover:text-olive-deep inline-flex items-center gap-1 transition-colors"
            >
              عرض الكل
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group relative block overflow-hidden rounded-2xl bg-sand-frame"
              >
                <div className="aspect-[4/5] w-full overflow-hidden">
                  {cat.imageUrl && (
                    <img
                      src={apiUrl(cat.imageUrl)}
                      alt={cat.nameAr}
                      width={400}
                      height={500}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-olive-deep/85 via-olive-deep/35 to-transparent flex flex-col justify-end p-4 sm:p-5 text-right">
                  <h3 className="font-display text-base sm:text-xl font-bold text-sand-white leading-snug truncate">
                    {cat.nameAr}
                  </h3>
                  {typeof cat.productCount === 'number' && (
                    <span className="mt-0.5 text-xs text-sand-light/80 tabular-nums">
                      {cat.productCount} منتج
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ==================== 4. PRIMARY EDITORIAL BANNER ==================== */}
      {banners[0] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl border border-olive/10 min-h-[260px] sm:min-h-[340px] flex items-center bg-sand-frame">
            <img
              src={apiUrl(banners[0].imageUrl)}
              alt={banners[0].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-sand-white/86 sm:bg-transparent sm:bg-gradient-to-l sm:from-sand-white/95 sm:via-sand-white/75 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 space-y-3.5">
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

      {/* ==================== 5. SECONDARY EDITORIAL BANNER (DEEP OLIVE) ==================== */}
      {banners[1] && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="relative overflow-hidden rounded-2xl min-h-[250px] sm:min-h-[320px] flex items-center bg-olive-deep">
            <img
              src={apiUrl(banners[1].imageUrl)}
              alt={banners[1].titleAr}
              className="absolute inset-0 h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-olive-deep/80 sm:bg-transparent sm:bg-gradient-to-l sm:from-olive-deep/92 sm:via-olive-deep/65 sm:to-transparent" />
            <div className="relative z-10 max-w-xl p-7 sm:p-12 space-y-3.5">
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
