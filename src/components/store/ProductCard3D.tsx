import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import type { ProductDTO } from '../../lib/api';
import { apiUrl } from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useCartStore } from '../../store/cartStore';

interface ProductCard3DProps {
  product: ProductDTO;
}

export function ProductCard3D({ product }: ProductCard3DProps) {
  const { settings, fmtYer, fmtSar } = useSiteConfig();
  const addItem = useCartStore((s) => s.addItem);

  const isOutOfStock = product.totalAvailableStock <= 0;
  const hasDiscount = Boolean(product.compareAtPriceYer && product.compareAtPriceYer > product.priceYer);
  const discountPercent = hasDiscount
    ? Math.round(((product.compareAtPriceYer! - product.priceYer) / product.compareAtPriceYer!) * 100)
    : 0;
  const displayImageUrl = product.primaryImageUrl || product.images?.[0]?.url || null;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock || product.hasVariants) return;
    const res = addItem({
      productId: product.id,
      variantId: null,
      slug: product.slug,
      nameAr: product.nameAr,
      variantLabelAr: null,
      imageUrl: displayImageUrl,
      unitPriceYer: product.priceYer,
      maxStock: product.stock,
      quantity: 1,
    });
    if (res.added === 0) {
      toast.warning(`وصلت للحد الأقصى المتوفر من "${product.nameAr}" في المخزون`);
    } else {
      toast.success(`تمت إضافة "${product.nameAr}" إلى السلة`);
    }
  };

  return (
    <Link to={`/products/${product.slug}`} className="group flex h-full flex-col min-w-0">
      {/* Photo-First Frame */}
      <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-sand-frame">
        {displayImageUrl ? (
          <img
            src={apiUrl(displayImageUrl)}
            alt={product.nameAr}
            width={400}
            height={400}
            loading="lazy"
            decoding="async"
            className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
              isOutOfStock ? 'opacity-65 grayscale-[25%]' : ''
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-olive/30">
            <ShoppingBag className="h-9 w-9 sm:h-11 sm:w-11" />
          </div>
        )}

        {/* Single Quiet Badge (Discount or Out of Stock) */}
        {isOutOfStock ? (
          <span className="absolute top-2.5 right-2.5 rounded-full bg-olive-deep/85 px-2.5 py-0.5 text-[11px] font-medium text-sand-white whitespace-nowrap">
            نفدت الكمية
          </span>
        ) : hasDiscount ? (
          <span
            dir="ltr"
            className="absolute top-2.5 right-2.5 rounded-full bg-sun px-2 py-0.5 text-[11px] font-bold text-ink-deep tabular-nums"
          >
            -{discountPercent}%
          </span>
        ) : null}
      </div>

      {/* Minimal Content Block */}
      <div className="flex flex-1 flex-col min-w-0 pt-3">
        <h3 className="font-heading text-[13px] sm:text-[15px] font-bold text-olive-deep leading-snug line-clamp-2 group-hover:text-olive transition-colors">
          {product.nameAr}
        </h3>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-sm sm:text-[15px] font-bold text-olive-deep tabular-nums leading-tight">
                {fmtYer(product.priceYer)}
              </span>
              {hasDiscount && (
                <span className="text-[11px] text-ink-soft/50 line-through tabular-nums">
                  {fmtYer(product.compareAtPriceYer!)}
                </span>
              )}
            </div>
            {settings.showSarEquivalent && (
              <div className="text-[11px] text-ink-soft/75 tabular-nums mt-0.5 truncate">
                ≈ {fmtSar(product.priceSar)}
              </div>
            )}
          </div>

          {!product.hasVariants && !isOutOfStock && (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`إضافة ${product.nameAr} للسلة`}
              className="shrink-0 flex h-8 w-8 items-center justify-center rounded-full border border-olive/18 bg-white text-olive-deep hover:bg-olive hover:text-sand-white hover:border-olive active:scale-95 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}
