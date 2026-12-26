import { ShoppingBag, Zap } from 'lucide-react';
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
          className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-olive/15 bg-sand-white/95 backdrop-blur-md shadow-[0_-6px_24px_rgba(38,40,24,0.12)] px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5">
            {/* Compact Price */}
            <div className="min-w-0 shrink-0">
              <div className="text-sm font-extrabold text-olive-deep tabular-nums leading-tight">
                {fmtYer(effectivePriceYer)}
              </div>
              {showSarEquivalent && (
                <div className="text-[11px] font-semibold text-olive tabular-nums">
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
                className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-xl border border-olive/30 bg-sand-light/70 px-3 text-xs font-bold text-olive-deep hover:bg-olive hover:text-sand-white disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>أضف للسلة</span>
              </button>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={onBuyNow}
                className="inline-flex h-[42px] flex-1 max-w-[140px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold btn-sun disabled:bg-sand-border/70 disabled:text-ink-soft disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{isOutOfStock ? 'غير متوفر' : 'اطلب الآن'}</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
