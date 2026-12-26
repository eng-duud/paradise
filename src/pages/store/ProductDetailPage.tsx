import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Truck,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { buildJsonLdGraph, normalizeSeoDescription, normalizeSeoTitle } from '@paradise/shared';
import { apiFetch, type ProductDTO } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useCartStore } from '../../store/cartStore';
import { ProductCard3D } from '../../components/store/ProductCard3D';
import { ProductShareButton } from '../../components/store/ProductShareButton';
import { ProductGallery } from '../../components/store/product/ProductGallery';
import { ProductLightbox } from '../../components/store/product/ProductLightbox';
import { ProductInfoTabs } from '../../components/store/product/ProductInfoTabs';
import { ProductStickyBar } from '../../components/store/product/ProductStickyBar';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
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
  const [showStickyBar, setShowStickyBar] = useState(false);

  const ctaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedImageIdx(0);
    setSlideDirection(1);
    setIsLightboxOpen(false);
    setQuantity(1);
    if (product?.hasVariants && product.variants.length > 0) {
      const firstAvailable =
        product.variants.find((v) => v.isActive && v.stock > 0) ?? product.variants[0];
      setSelectedVariantId(firstAvailable.id);
    } else {
      setSelectedVariantId(null);
    }
  }, [product?.id, product?.hasVariants, product?.variants]);

  // Show mobile sticky buy bar only when primary CTA row scrolls out of view
  useEffect(() => {
    const el = ctaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setShowStickyBar(!entry.isIntersecting);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product?.id]);

  const productSeoTitle = normalizeSeoTitle(
    product
      ? `${product.nameAr} | ${settings.storeNameAr}`
      : `${settings.storeNameAr} | ${settings.storeNameEn}`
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
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://paradise-opal.vercel.app';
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
    canonicalPath: product
      ? `/products/${encodeURIComponent(product.slug)}`
      : `/products/${encodeURIComponent(slug ?? '')}`,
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

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-3.5 sm:px-6 pt-3 pb-16 sm:py-6 space-y-4">
        <div className="h-4 w-48 rounded-full skeleton-shimmer" />
        <div className="surface-plinth rounded-[1.4rem] sm:rounded-[2rem] p-3.5 sm:p-6 lg:p-7 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8">
          <div className="lg:col-span-5 h-[245px] sm:h-[300px] lg:h-[420px] rounded-2xl skeleton-shimmer" />
          <div className="lg:col-span-7 space-y-3.5 py-1">
            <div className="h-5 w-28 rounded-full skeleton-shimmer" />
            <div className="h-8 w-3/4 rounded-xl skeleton-shimmer" />
            <div className="h-16 w-full rounded-xl skeleton-shimmer" />
            <div className="h-12 w-full rounded-xl skeleton-shimmer" />
            <div className="h-10 w-full rounded-xl skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 space-y-4">
          <h1 className="text-2xl font-extrabold text-olive-deep">المنتج غير موجود</h1>
          <p className="text-sm text-ink-soft">ربما تم حذف هذا المنتج أو تغيير رابطه.</p>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-sun"
          >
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
  const hasDiscount = Boolean(
    product.compareAtPriceYer && product.compareAtPriceYer > effectivePriceYer
  );
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPriceYer! - effectivePriceYer) / product.compareAtPriceYer!) * 100)
    : 0;

  const addSelectedToCart = () => {
    if (product.hasVariants && !activeVariant) {
      toast.error('يرجى اختيار أحد الخيارات المتاحة');
      return null;
    }
    if (isOutOfStock) return null;
    return addItem({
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
  };

  const handleAddToCart = () => {
    const res = addSelectedToCart();
    if (!res) return;
    if (res.added === 0) {
      toast.warning(`وصلت للحد الأقصى المتوفر (${maxStock}) من "${product.nameAr}" في السلة`);
    } else if (res.reachedMaxStock) {
      toast.info(`تمت إضافة ${res.added} قطعة (الحد الأقصى المتوفر بالمخزون)`);
    } else {
      toast.success(`تمت إضافة ${res.added} من "${product.nameAr}" إلى السلة`);
    }
  };

  const handleBuyNow = () => {
    const res = addSelectedToCart();
    if (!res) return;
    if (res.added === 0) {
      toast.info(`الكمية المتوفرة من "${product.nameAr}" موجودة مسبقاً في سلتك`);
    }
    navigate('/checkout');
  };

  return (
    <div className="mx-auto max-w-7xl px-3.5 sm:px-6 pt-3 pb-24 lg:pb-12 sm:py-5 lg:py-6 space-y-5 sm:space-y-8">
      {/* Compact Breadcrumb + Product Card */}
      <div>
        <nav
          aria-label="مسار التصفح"
          className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-olive"
        >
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
              <Link
                to={`/category/${product.categorySlug}`}
                className="hover:text-olive-deep transition-colors"
              >
                {product.categoryNameAr}
              </Link>
            </>
          )}
          <span className="text-olive/40">/</span>
          <span className="text-olive-deep truncate max-w-[180px] sm:max-w-[260px]">
            {product.nameAr}
          </span>
        </nav>

        {/* Main Compact Above-the-Fold Plinth */}
        <div className="surface-plinth rounded-[1.4rem] sm:rounded-[2rem] p-3.5 sm:p-6 lg:p-7">
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:gap-8 lg:grid-cols-12 items-start">
            {/* Gallery Column (5/12 on Desktop, Compact ~245px on Mobile) */}
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              <ProductGallery
                productNameAr={product.nameAr}
                images={images}
                selectedIndex={selectedImageIdx}
                slideDirection={slideDirection}
                discountPercent={discountPercent}
                isOutOfStock={isOutOfStock}
                onSelect={goToImage}
                onPrev={goPrev}
                onNext={goNext}
                onOpenLightbox={() => setIsLightboxOpen(true)}
              />
            </div>

            {/* Info & Purchase Column (7/12 on Desktop, Visible Above the Fold) */}
            <div className="lg:col-span-7 flex flex-col gap-3 sm:gap-4">
              {/* Top Meta Row: Category + Availability Badge */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {product.categoryNameAr && (
                    <Link
                      to={`/category/${product.categorySlug}`}
                      className="inline-flex items-center rounded-full bg-olive/10 px-3 py-0.5 text-[11px] sm:text-xs font-bold text-olive hover:bg-olive hover:text-sand-white transition-colors"
                    >
                      {product.categoryNameAr}
                    </Link>
                  )}
                  {isOutOfStock ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      نفدت الكمية
                    </span>
                  ) : maxStock <= product.lowStockThreshold ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sun/45 border border-sun-hover/40 px-2.5 py-0.5 text-[11px] font-bold text-ink-deep tabular-nums">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      متبقي {maxStock} فقط
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-olive/10 border border-olive/15 px-2.5 py-0.5 text-[11px] font-bold text-olive-deep tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5 text-olive" aria-hidden="true" />
                      متوفر ({maxStock})
                    </span>
                  )}
                </div>

                {(activeVariant?.sku || product.sku) && (
                  <span className="text-[11px] text-ink-soft/75 font-latin tabular-nums">
                    SKU: {activeVariant?.sku ?? product.sku}
                  </span>
                )}
              </div>

              {/* Title + Minimal Icon-Only Share Button */}
              <div className="flex items-start justify-between gap-2.5">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-olive-deep leading-snug tracking-tight min-w-0">
                  {product.nameAr}
                </h1>
                <ProductShareButton
                  title={`${product.nameAr} | ${settings.storeNameAr}`}
                  text={`${product.nameAr} — ${fmtYer(effectivePriceYer)}${
                    settings.showSarEquivalent ? ` (≈ ${fmtSar(effectivePriceSar)})` : ''
                  }`}
                />
              </div>

              {/* Compact Price Bar */}
              <div className="rounded-xl sm:rounded-2xl bg-sand-white border border-olive/12 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-xs flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-olive-deep tabular-nums">
                    {fmtYer(effectivePriceYer)}
                  </span>
                  {hasDiscount && (
                    <span className="text-xs sm:text-sm text-ink-soft/55 line-through tabular-nums">
                      {fmtYer(product.compareAtPriceYer!)}
                    </span>
                  )}
                </div>
                {settings.showSarEquivalent && (
                  <span className="text-xs sm:text-sm font-bold text-olive tabular-nums">
                    ≈ {fmtSar(effectivePriceSar)}
                  </span>
                )}
              </div>

              {/* Short Summary (capped to 2 lines so buy buttons stay above the fold) */}
              {product.shortDescriptionAr && (
                <p className="text-xs sm:text-sm leading-relaxed text-ink-soft line-clamp-2">
                  {product.shortDescriptionAr}
                </p>
              )}

              {/* Compact Variants Picker */}
              {product.hasVariants && product.variants.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-olive-deep">الخيار المتاح:</div>
                  <div className="flex flex-wrap gap-2">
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
                          className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold border-2 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-olive text-sand-white border-olive shadow-xs'
                              : vOut
                                ? 'bg-sand-light/60 text-ink-soft/60 border-sand-border/50 line-through'
                                : 'bg-sand-white text-olive-deep border-olive/18 hover:border-olive'
                          }`}
                        >
                          <span>{variant.labelAr}</span>
                          {variant.priceYer && variant.priceYer !== product.priceYer && (
                            <span className="mr-1.5 text-[11px] opacity-85 tabular-nums">
                              ({fmtYer(variant.priceYer)})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Primary Purchase Controls (observed for mobile sticky bar) */}
              <div ref={ctaRef} className="pt-1 flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                {/* Quantity Stepper */}
                <div className="inline-flex h-11 shrink-0 items-center rounded-xl bg-sand-white border border-olive/20 px-0.5 shadow-xs">
                  <button
                    type="button"
                    disabled={quantity <= 1 || isOutOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-olive-deep hover:bg-sand-light disabled:opacity-40 cursor-pointer"
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    disabled={quantity >= maxStock || isOutOfStock}
                    onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-olive-deep hover:bg-sand-light disabled:opacity-40 cursor-pointer"
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {/* Add to Cart + Buy Now */}
                <div className="grid flex-1 min-w-[200px] grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-olive/35 bg-sand-light/70 px-3 text-xs sm:text-sm font-bold text-olive-deep hover:bg-olive hover:text-sand-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isOutOfStock ? 'غير متوفر' : 'إضافة للسلة'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={handleBuyNow}
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-extrabold btn-sun disabled:bg-sand-border/70 disabled:text-ink-soft disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isOutOfStock ? 'نفدت الكمية' : 'اطلب الآن'}</span>
                  </button>
                </div>
              </div>

              {/* Slim Assurance Strip */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div className="surface-subtle rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-olive-deep">
                  <Truck className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-olive shrink-0" aria-hidden="true" />
                  <span className="truncate tabular-nums">
                    {settings.freeShippingThresholdYer
                      ? `شحن مجاني فوق ${fmtYer(settings.freeShippingThresholdYer)}`
                      : 'توصيل سريع لمدينتك'}
                  </span>
                </div>
                <div className="surface-subtle rounded-xl px-3 py-2 flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-olive-deep">
                  <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-olive shrink-0" aria-hidden="true" />
                  <span className="truncate">تثبيت سعر الصرف</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Product Details / Shipping / Returns Tabs */}
      <ProductInfoTabs
        descriptionAr={product.descriptionAr}
        shortDescriptionAr={product.shortDescriptionAr}
        sku={activeVariant?.sku ?? product.sku}
        shippingPolicyAr={settings.shippingPolicyAr}
        returnPolicyAr={settings.returnPolicyAr}
        freeShippingThresholdYer={settings.freeShippingThresholdYer}
        shippingZones={shippingZones}
        fmtYer={fmtYer}
      />

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-4 sm:space-y-5 pt-2">
          <div className="space-y-0.5">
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

      {/* Smart Mobile Sticky Bottom Buy Bar */}
      <ProductStickyBar
        visible={showStickyBar && !isLightboxOpen}
        effectivePriceYer={effectivePriceYer}
        effectivePriceSar={effectivePriceSar}
        showSarEquivalent={settings.showSarEquivalent}
        isOutOfStock={isOutOfStock}
        fmtYer={fmtYer}
        fmtSar={fmtSar}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      {/* Full-Screen Accessible Lightbox Modal */}
      <ProductLightbox
        isOpen={isLightboxOpen}
        productNameAr={product.nameAr}
        images={images}
        selectedIndex={selectedImageIdx}
        slideDirection={slideDirection}
        onSelect={goToImage}
        onPrev={goPrev}
        onNext={goNext}
        onClose={() => setIsLightboxOpen(false)}
      />
    </div>
  );
}
