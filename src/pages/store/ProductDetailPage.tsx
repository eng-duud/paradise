import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  X,
  Truck,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, apiUrl, type ProductDTO } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useCartStore } from '../../store/cartStore';
import { ProductCard3D } from '../../components/store/ProductCard3D';
import { ProductShareButton } from '../../components/store/ProductShareButton';

const SWIPE_THRESHOLD_PX = 40;

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, shippingZones, fmtYer, fmtSar, toSar } = useSiteConfig();
  const addItem = useCartStore((s) => s.addItem);

  const { data, isLoading, error } = useQuery<{ product: ProductDTO; related: ProductDTO[] }>({
    queryKey: ['product', slug],
    queryFn: () => apiFetch(`/api/products/${slug}`),
    enabled: Boolean(slug),
  });

  const product = data?.product;
  const related = data?.related ?? [];
  const images = product?.images ?? [];
  const totalImages = images.length;

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const pointerStartXRef = useRef<number | null>(null);
  const didSwipeRef = useRef(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lightboxThumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSlideDirection(1);
    setIsLightboxOpen(false);
    setQuantity(1);
    if (product?.hasVariants && product.variants.length > 0) {
      const firstAvailable = product.variants.find((v) => v.isActive && v.stock > 0) ?? product.variants[0];
      setSelectedVariantId(firstAvailable.id);
    } else {
      setSelectedVariantId(null);
    }
  }, [product?.id, product?.hasVariants, product?.variants]);

  const productSeoTitle = normalizeSeoTitle(
    product ? `${product.nameAr} | ${settings.storeNameAr}` : `${settings.storeNameAr} | ${settings.storeNameEn}`
  );
  const productSeoDesc = useMemo(() => {
    if (!product) return settings.seoDescription || settings.storeNameAr;
    const pricePart = `السعر: ${fmtYer(product.priceYer)}${
      settings.showSarEquivalent ? ` (≈ ${fmtSar(product.priceSar)})` : ''
    }`;
    return normalizeSeoDescription(
      [pricePart, product.shortDescriptionAr, product.descriptionAr],
      product.nameAr
    );
  }, [product, settings.seoDescription, settings.storeNameAr, settings.showSarEquivalent, fmtYer, fmtSar]);

  const productJsonLd = useMemo(() => {
    if (!product) return null;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app';
    const canonicalUrl = `${origin}/products/${encodeURIComponent(product.slug)}`;
    return buildJsonLdGraph({
      origin,
      canonicalUrl,
      pageType: 'product',
      settings,
      shippingZones,
      product: {
        slug: product.slug,
        nameAr: product.nameAr,
        shortDescriptionAr: product.shortDescriptionAr,
        descriptionAr: product.descriptionAr,
        priceYer: product.priceYer,
        priceSar: product.priceSar,
        sku: product.sku,
        primaryImageUrl: product.primaryImageUrl,
        imageUrls: product.images.map((i) => i.url),
        categorySlug: product.categorySlug ?? null,
        categoryNameAr: product.categoryNameAr ?? null,
        inStock: product.totalAvailableStock > 0,
        hasVariants: product.hasVariants,
        variants: product.variants
          .filter((v) => v.isActive)
          .map((v) => ({
            sku: v.sku,
            labelAr: v.labelAr,
            effectivePriceYer: v.effectivePriceYer,
            stock: v.stock,
          })),
      },
    });
  }, [product, settings, shippingZones]);

  usePageSeo({
    title: productSeoTitle,
    description: productSeoDesc,
    canonicalPath: product ? `/products/${encodeURIComponent(product.slug)}` : `/products/${encodeURIComponent(slug ?? '')}`,
    ogType: product ? 'product' : 'website',
    ogImage: product?.primaryImageUrl || product?.images[0]?.url || settings.ogImageUrl,
    ogImageAlt: product?.nameAr || settings.storeNameAr,
    jsonLd: productJsonLd,
  });

  const goToImage = useCallback(
    (nextIdx: number) => {
      if (totalImages <= 0) return;
      const wrapped = ((nextIdx % totalImages) + totalImages) % totalImages;
      if (wrapped === selectedImageIdx) return;
      setSlideDirection(nextIdx > selectedImageIdx ? 1 : -1);
      setSelectedImageIdx(wrapped);
    },
    [totalImages, selectedImageIdx]
  );

  const goNext = useCallback(() => {
    if (totalImages <= 1) return;
    setSlideDirection(1);
    setSelectedImageIdx((prev) => (prev + 1) % totalImages);
  }, [totalImages]);

  const goPrev = useCallback(() => {
    if (totalImages <= 1) return;
    setSlideDirection(-1);
    setSelectedImageIdx((prev) => (prev - 1 + totalImages) % totalImages);
  }, [totalImages]);

  const isFirstThumbSyncRef = useRef(true);

  // Keep active thumbnail visible horizontally inside its own strip without scrolling the page vertically
  useEffect(() => {
    if (isFirstThumbSyncRef.current) {
      isFirstThumbSyncRef.current = false;
      return;
    }

    const scrollStripToThumb = (thumb: HTMLButtonElement | null) => {
      const container = thumb?.parentElement;
      if (!thumb || !container) return;
      const thumbRect = thumb.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      if (thumbRect.left < containerRect.left || thumbRect.right > containerRect.right) {
        const offset =
          thumbRect.left - containerRect.left - (containerRect.width - thumbRect.width) / 2;
        container.scrollBy({ left: offset, behavior: 'smooth' });
      }
    };

    scrollStripToThumb(thumbRefs.current[selectedImageIdx]);
    if (isLightboxOpen) {
      scrollStripToThumb(lightboxThumbRefs.current[selectedImageIdx]);
    }
  }, [selectedImageIdx, isLightboxOpen]);

  // Lightbox keyboard support + body scroll lock
  useEffect(() => {
    if (!isLightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (e.key === 'ArrowLeft') {
        // RTL: ArrowLeft advances to the next image
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowRight') {
        // RTL: ArrowRight returns to the previous image
        e.preventDefault();
        goPrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isLightboxOpen, goNext, goPrev]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (totalImages <= 1) return;
    if ((e.target as HTMLElement).closest('button[data-gallery-control="true"]')) return;
    pointerStartXRef.current = e.clientX;
    didSwipeRef.current = false;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (pointerStartXRef.current === null) return;
    const deltaX = e.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      didSwipeRef.current = true;
      // RTL gesture: dragging right (positive deltaX) flips forward to the next image
      if (deltaX > 0) goNext();
      else goPrev();
    }
  };

  const handlePointerCancel = () => {
    pointerStartXRef.current = null;
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 sm:px-6">
        <div className="surface-plinth rounded-[2rem] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-6 aspect-square rounded-[1.75rem] skeleton-shimmer" />
          <div className="lg:col-span-6 space-y-5 py-2">
            <div className="h-5 w-28 rounded-full skeleton-shimmer" />
            <div className="h-10 w-3/4 rounded-xl skeleton-shimmer" />
            <div className="h-24 w-full rounded-2xl skeleton-shimmer" />
            <div className="h-14 w-full rounded-2xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="surface-plinth rounded-[2rem] p-10 space-y-4">
          <h1 className="text-2xl font-extrabold text-olive-deep">المنتج غير موجود</h1>
          <p className="text-sm text-ink-soft">ربما تم حذف هذا المنتج أو تغيير رابطه.</p>
          <Link to="/products" className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun">
            <ArrowRight className="h-4 w-4" />
            العودة للمنتجات
          </Link>
        </div>
      </div>
    );
  }

  const activeVariant = product.hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) ?? null
    : null;

  const effectivePriceYer = activeVariant?.effectivePriceYer ?? product.priceYer;
  const effectivePriceSar = toSar(effectivePriceYer);
  const maxStock = product.hasVariants ? (activeVariant?.stock ?? 0) : product.stock;
  const isOutOfStock = maxStock <= 0;
  const currentImage = images[selectedImageIdx] ?? images[0];
  const hasDiscount = Boolean(product.compareAtPriceYer && product.compareAtPriceYer > effectivePriceYer);
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPriceYer! - effectivePriceYer) / product.compareAtPriceYer!) * 100)
    : 0;

  const handleAddToCart = () => {
    if (product.hasVariants && !activeVariant) {
      toast.error('يرجى اختيار أحد الخيارات المتاحة');
      return;
    }
    if (isOutOfStock) return;
    const res = addItem({
      productId: product.id,
      variantId: activeVariant?.id ?? null,
      slug: product.slug,
      nameAr: product.nameAr,
      variantLabelAr: activeVariant?.labelAr ?? null,
      imageUrl: product.primaryImageUrl ?? currentImage?.url ?? null,
      unitPriceYer: effectivePriceYer,
      maxStock,
      quantity,
    });
    if (res.added === 0) {
      toast.warning(`وصلت للحد الأقصى المتوفر (${maxStock}) من "${product.nameAr}" في السلة`);
    } else if (res.reachedMaxStock) {
      toast.info(`تمت إضافة ${res.added} قطعة (الحد الأقصى المتوفر بالمخزون)`);
    } else {
      toast.success(`تمت إضافة ${res.added} من "${product.nameAr}" إلى السلة`);
    }
  };

  const handleStageClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (currentImage) setIsLightboxOpen(true);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-9 sm:px-6 space-y-12 sm:space-y-16">
      {/* Breadcrumb */}
      <nav aria-label="مسار التصفح" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-olive">
        <Link to="/" className="hover:text-olive-deep transition-colors">
          الرئيسية
        </Link>
        <span className="text-olive/40">/</span>
        <Link to="/products" className="hover:text-olive-deep transition-colors">
          المنتجات
        </Link>
        {product.categoryNameAr && (
          <>
            <span className="text-olive/40">/</span>
            <Link to={`/category/${product.categorySlug}`} className="hover:text-olive-deep transition-colors">
              {product.categoryNameAr}
            </Link>
          </>
        )}
        <span className="text-olive/40">/</span>
        <span className="text-olive-deep truncate max-w-[220px]">{product.nameAr}</span>
      </nav>

      {/* Main 2-Column Product Plinth */}
      <div className="surface-plinth rounded-[1.75rem] sm:rounded-[2.25rem] p-5 sm:p-8 lg:p-11">
        <div className="grid grid-cols-1 gap-8 lg:gap-12 lg:grid-cols-12 items-start">
          {/* Interactive Multi-Image Gallery (Right Column in RTL) */}
          <div className="lg:col-span-6 space-y-3.5 sm:space-y-4 lg:sticky lg:top-24">
            <div
              className={`group relative aspect-square w-full overflow-hidden rounded-[1.4rem] sm:rounded-[1.75rem] bg-sand-light border border-white/80 shadow-card select-none touch-pan-y ${
                currentImage ? 'cursor-zoom-in' : ''
              }`}
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onClick={handleStageClick}
            >
              {currentImage ? (
                <AnimatePresence mode="wait" initial={false}>
                  <motion.img
                    key={currentImage.id}
                    src={apiUrl(currentImage.url)}
                    alt={currentImage.altAr || product.nameAr}
                    width={800}
                    height={800}
                    fetchPriority="high"
                    decoding="async"
                    initial={{ opacity: 0, x: slideDirection * -18, scale: 0.985 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: slideDirection * 18, scale: 0.985 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                </AnimatePresence>
              ) : (
                <div className="flex h-full w-full items-center justify-center text-olive/35">
                  <ShoppingBag className="h-16 w-16" />
                </div>
              )}

              {/* Counter Badge */}
              {totalImages > 1 && (
                <div
                  dir="ltr"
                  className="pointer-events-none absolute top-3.5 right-3.5 z-20 rounded-full bg-olive-deep/82 px-3 py-1 text-xs font-bold text-sand-white backdrop-blur-md shadow-sm tabular-nums"
                >
                  {selectedImageIdx + 1} / {totalImages}
                </div>
              )}

              {/* Zoom Button */}
              {currentImage && (
                <button
                  type="button"
                  data-gallery-control="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsLightboxOpen(true);
                  }}
                  aria-label="تكبير الصورة"
                  title="تكبير الصورة"
                  className="absolute top-3.5 left-3.5 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-sand-white/92 text-olive-deep backdrop-blur-md shadow-sm hover:bg-sun hover:text-ink-deep cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4 sm:h-5 sm:w-5" />
                </button>
              )}

              {/* RTL-aware Prev / Next Controls */}
              {totalImages > 1 && (
                <>
                  <button
                    type="button"
                    data-gallery-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      goPrev();
                    }}
                    aria-label="الصورة السابقة"
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-sand-white/90 text-olive-deep backdrop-blur-md shadow-card hover:bg-olive hover:text-sand-white cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    data-gallery-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      goNext();
                    }}
                    aria-label="الصورة التالية"
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-sand-white/90 text-olive-deep backdrop-blur-md shadow-card hover:bg-olive hover:text-sand-white cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Dot indicators (overlay on mobile) */}
              {totalImages > 1 && (
                <div className="absolute inset-x-0 bottom-3 z-20 flex sm:hidden items-center justify-center gap-1.5">
                  {images.map((img, idx) => {
                    const active = idx === selectedImageIdx;
                    return (
                      <button
                        key={img.id}
                        type="button"
                        data-gallery-control="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToImage(idx);
                        }}
                        aria-label={`عرض الصورة ${idx + 1}`}
                        className={`h-2 rounded-full transition-all cursor-pointer shadow-sm ${
                          active ? 'w-6 bg-sun' : 'w-2 bg-sand-white/75 hover:bg-sand-white'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            {/* Scrollable Thumbnail Strip */}
            {totalImages > 1 && (
              <div
                className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto pb-1 snap-x snap-mandatory [scrollbar-width:thin]"
                aria-label="صور المنتج المصغرة"
              >
                {images.map((img, idx) => {
                  const active = idx === selectedImageIdx;
                  return (
                    <button
                      key={img.id}
                      ref={(el) => {
                        thumbRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => goToImage(idx)}
                      aria-label={img.altAr || `صورة ${idx + 1} للمنتج`}
                      aria-current={active ? 'true' : undefined}
                      className={`shrink-0 snap-start h-16 w-16 sm:h-20 sm:w-20 overflow-hidden rounded-xl border-2 cursor-pointer transition-all ${
                        active
                          ? 'border-olive ring-2 ring-olive/25 opacity-100 shadow-xs'
                          : 'border-white/70 opacity-70 hover:opacity-100 hover:border-olive/50'
                      }`}
                    >
                      <img
                        src={apiUrl(img.url)}
                        alt={img.altAr || product.nameAr}
                        width={80}
                        height={80}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Product Info & Purchase Panel (Left Column in RTL) */}
          <div className="lg:col-span-6 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              {product.categoryNameAr && (
                <Link
                  to={`/category/${product.categorySlug}`}
                  className="inline-block rounded-full bg-olive/10 px-3.5 py-1 text-xs font-bold text-olive hover:bg-olive hover:text-sand-white transition-colors"
                >
                  {product.categoryNameAr}
                </Link>
              )}
              {(activeVariant?.sku || product.sku) && (
                <span className="text-xs text-ink-soft/75 font-latin tabular-nums">
                  SKU: {activeVariant?.sku ?? product.sku}
                </span>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-olive-deep leading-tight tracking-tight min-w-0">
                {product.nameAr}
              </h1>
              <ProductShareButton
                title={`${product.nameAr} | ${settings.storeNameAr}`}
                text={`${product.nameAr} — ${fmtYer(effectivePriceYer)}${
                  settings.showSarEquivalent ? ` (≈ ${fmtSar(effectivePriceSar)})` : ''
                }`}
              />
            </div>

            {/* Price & Availability Panel */}
            <div className="mt-5 rounded-2xl bg-sand-white border border-olive/12 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-2xl sm:text-3xl font-extrabold text-olive-deep tabular-nums">
                    {fmtYer(effectivePriceYer)}
                  </span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm text-ink-soft/55 line-through tabular-nums">
                        {fmtYer(product.compareAtPriceYer!)}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded-full bg-sun px-2.5 py-0.5 text-xs font-extrabold text-ink-deep tabular-nums"
                      >
                        -{discountPercent}%
                      </span>
                    </>
                  )}
                </div>
                {settings.showSarEquivalent && (
                  <div className="mt-1.5 text-sm font-bold text-olive tabular-nums">
                    المقابل بالريال السعودي: ≈ {fmtSar(effectivePriceSar)}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold">
                {isOutOfStock ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1.5 text-rose-800">
                    <AlertTriangle className="h-4 w-4" />
                    نفدت الكمية
                  </span>
                ) : maxStock <= product.lowStockThreshold ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sun/45 border border-sun-hover/40 px-3 py-1.5 text-ink-deep">
                    <AlertTriangle className="h-4 w-4" />
                    متبقي {maxStock} قطع فقط
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-olive/12 border border-olive/20 px-3 py-1.5 text-olive-deep">
                    <CheckCircle2 className="h-4 w-4 text-olive" />
                    متوفر ({maxStock} قطعة)
                  </span>
                )}
              </div>
            </div>

            {product.shortDescriptionAr && (
              <p className="mt-5 text-base leading-relaxed text-ink-soft">{product.shortDescriptionAr}</p>
            )}

            {/* Variants Picker */}
            {product.hasVariants && product.variants.length > 0 && (
              <div className="mt-6 space-y-2.5">
                <label className="block text-sm font-bold text-olive-deep">اختر الخيار المتاح:</label>
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((variant) => {
                    const selected = variant.id === selectedVariantId;
                    const vOut = variant.stock <= 0;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setQuantity(1);
                        }}
                        className={`rounded-xl px-4 py-2.5 text-sm font-bold border-2 cursor-pointer ${
                          selected
                            ? 'bg-olive text-sand-white border-olive shadow-xs'
                            : vOut
                              ? 'bg-sand-light/60 text-ink-soft/60 border-sand-border/50 line-through'
                              : 'bg-sand-white text-olive-deep border-olive/18 hover:border-olive'
                        }`}
                      >
                        <span>{variant.labelAr}</span>
                        {variant.priceYer && variant.priceYer !== product.priceYer && (
                          <span className="mr-2 text-xs opacity-85 tabular-nums">
                            ({fmtYer(variant.priceYer)})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to Cart Row */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-2xl bg-sand-white border border-olive/20 p-1 shadow-xs">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 rounded-xl text-olive-deep hover:bg-sand-light cursor-pointer"
                  aria-label="تقليل الكمية"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-base font-bold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  disabled={quantity >= maxStock}
                  onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                  className="p-2.5 rounded-xl text-olive-deep hover:bg-sand-light disabled:opacity-40 cursor-pointer"
                  aria-label="زيادة الكمية"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-base btn-sun disabled:bg-sand-border/70 disabled:text-ink-soft disabled:cursor-not-allowed cursor-pointer"
              >
                <ShoppingBag className="h-5 w-5" />
                {isOutOfStock ? 'نفدت الكمية حالياً' : 'إضافة إلى السلة'}
              </button>
            </div>

            {/* Compact Assurance Grid */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="surface-subtle rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-olive-deep">
                <Truck className="h-4 w-4 text-olive shrink-0" />
                <span className="tabular-nums">
                  {settings.freeShippingThresholdYer
                    ? `شحن مجاني فوق ${fmtYer(settings.freeShippingThresholdYer)}`
                    : 'توصيل سريع إلى مدينتك'}
                </span>
              </div>
              <div className="surface-subtle rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-olive-deep">
                <ShieldCheck className="h-4 w-4 text-olive shrink-0" />
                <span>تثبيت سعر الصرف لحظة الطلب</span>
              </div>
            </div>

            {/* Product Description */}
            {product.descriptionAr && (
              <div className="mt-7 border-t border-olive/12 pt-6">
                <h2 className="text-base font-extrabold text-olive-deep mb-2.5">تفاصيل المنتج</h2>
                <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">{product.descriptionAr}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-6">
          <div className="space-y-1">
            <span className="section-eyebrow">قد يعجبك أيضاً</span>
            <h2 className="section-title text-xl sm:text-2xl">منتجات مشابهة</h2>
          </div>
          <div className="grid grid-cols-2 gap-3.5 sm:gap-5 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard3D key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Full-Screen Lightbox Modal */}
      <AnimatePresence>
        {isLightboxOpen && currentImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`معرض صور ${product.nameAr}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex flex-col bg-ink-deep/94 backdrop-blur-md"
            onClick={() => setIsLightboxOpen(false)}
          >
            {/* Top Bar */}
            <div
              className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4 text-sand-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 min-w-0">
                {totalImages > 1 && (
                  <span
                    dir="ltr"
                    className="shrink-0 rounded-full bg-sand-white/15 px-3 py-1 text-xs font-bold text-sun tabular-nums"
                  >
                    {selectedImageIdx + 1} / {totalImages}
                  </span>
                )}
                <span className="truncate text-sm font-semibold text-sand-light">
                  {currentImage.altAr || product.nameAr}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label="إغلاق المعرض"
                className="shrink-0 flex h-10 w-10 items-center justify-center rounded-full bg-sand-white/15 text-sand-white hover:bg-sun hover:text-ink-deep cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Stage */}
            <div
              className="relative flex-1 flex items-center justify-center px-3 sm:px-16 pb-4 min-h-0 touch-pan-y select-none"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsLightboxOpen(false);
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={currentImage.id}
                  src={apiUrl(currentImage.url)}
                  alt={currentImage.altAr || product.nameAr}
                  initial={{ opacity: 0, scale: 0.96, x: slideDirection * -24 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.96, x: slideDirection * 24 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  draggable={false}
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl"
                />
              </AnimatePresence>

              {totalImages > 1 && (
                <>
                  <button
                    type="button"
                    data-gallery-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      goPrev();
                    }}
                    aria-label="الصورة السابقة"
                    className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-sand-white/18 text-sand-white backdrop-blur-md hover:bg-sun hover:text-ink-deep cursor-pointer"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    data-gallery-control="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      goNext();
                    }}
                    aria-label="الصورة التالية"
                    className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-sand-white/18 text-sand-white backdrop-blur-md hover:bg-sun hover:text-ink-deep cursor-pointer"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                </>
              )}
            </div>

            {/* Bottom Thumbnail Strip */}
            {totalImages > 1 && (
              <div
                className="flex items-center justify-center gap-2 overflow-x-auto px-4 pb-5 pt-2"
                onClick={(e) => e.stopPropagation()}
              >
                {images.map((img, idx) => {
                  const active = idx === selectedImageIdx;
                  return (
                    <button
                      key={img.id}
                      ref={(el) => {
                        lightboxThumbRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => goToImage(idx)}
                      aria-label={`عرض الصورة ${idx + 1}`}
                      className={`shrink-0 h-14 w-14 sm:h-16 sm:w-16 overflow-hidden rounded-xl border-2 cursor-pointer transition-all ${
                        active
                          ? 'border-sun ring-2 ring-sun/40 opacity-100'
                          : 'border-transparent opacity-55 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={apiUrl(img.url)}
                        alt={img.altAr || product.nameAr}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
