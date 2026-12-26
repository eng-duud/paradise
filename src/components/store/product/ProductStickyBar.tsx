import { AnimatePresence, motion } from 'framer-motion';

interface ProductStickyBarProps {
  visible: boolean;
  effectivePriceYer: number;
  effectivePriceSar: number;
  showSarEquivalent: boolean;
  isOutOfStock: boolean;
  fmtYer: (amountYer: number) => string;
  fmtSar: (amountSar: number) => string;
  onAddToCart: () => void;
  onBuyNow: () => void;
}

export function ProductStickyBar({
  visible,
  effectivePriceYer,
  effectivePriceSar,
  showSarEquivalent,
  isOutOfStock,
  fmtYer,
  fmtSar,
  onAddToCart,
  onBuyNow,
}: ProductStickyBarProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label="شريط الشراء السريع"
          initial={{ y: '100%', opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-olive/12 bg-white/95 backdrop-blur-md px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5">
            {/* Compact Price */}
            <div className="min-w-0 shrink-0">
              <div className="text-sm font-bold text-olive-deep tabular-nums leading-tight">
                {fmtYer(effectivePriceYer)}
              </div>
              {showSarEquivalent && (
                <div className="text-[11px] text-ink-soft/75 tabular-nums">
                  ≈ {fmtSar(effectivePriceSar)}
                </div>
              )}
            </div>

            {/* Dual Actions */}
            <div className="flex flex-1 items-center justify-end gap-2">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={onAddToCart}
                aria-label="إضافة إلى السلة"
                className="inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-xs font-semibold btn-outline-olive disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                أضف للسلة
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={onBuyNow}
                className="inline-flex h-10 flex-1 max-w-[140px] items-center justify-center rounded-xl px-4 text-xs font-bold btn-sun disabled:bg-sand-border/70 disabled:text-ink-soft disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                {isOutOfStock ? 'غير متوفر' : 'اطلب الآن'}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
