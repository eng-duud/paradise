import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowLeft, Truck, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useCartStore } from '../../store/cartStore';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { apiUrl } from '../../lib/api';

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, getSubtotalYer, syncWithServer } =
    useCartStore();
  const { settings, fmtYer, fmtYerAsSar } = useSiteConfig();

  useEffect(() => {
    if (!isDrawerOpen || items.length === 0) return;
    void syncWithServer().then((res) => {
      if (res.removedCount > 0) {
        toast.warning(`تمت إزالة ${res.removedCount} منتج غير متوفر حالياً من السلة`);
      } else if (res.adjustedCount > 0 || res.priceChangedCount > 0) {
        toast.info('تم تحديث أسعار أو كميات بعض المنتجات حسب آخر حالة للمخزون');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDrawerOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, closeDrawer]);

  const subtotalYer = getSubtotalYer();
  const totalPieces = items.reduce((s, i) => s + i.quantity, 0);
  const threshold = settings.freeShippingThresholdYer;
  const hasThreshold = threshold !== null && threshold > 0;
  const progress = hasThreshold ? Math.min(100, Math.round((subtotalYer / threshold) * 100)) : 0;
  const remaining = hasThreshold ? Math.max(0, threshold - subtotalYer) : 0;

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeDrawer}
            className="fixed inset-0 z-50 bg-olive-deep/45 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col bg-sand-card shadow-[var(--shadow-drawer)] border-r border-white/70"
            aria-label="سلة التسوق"
            role="dialog"
            aria-modal="true"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-olive/12 bg-sand-white/75 px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-olive text-sun shadow-xs">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-olive-deep leading-tight">سلة التسوق</h2>
                  <p className="text-xs font-medium text-ink-soft tabular-nums mt-0.5">{totalPieces} قطعة</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-olive/15 bg-sand-white text-olive-deep hover:bg-sand-light cursor-pointer"
                aria-label="إغلاق السلة"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Free shipping meter */}
            {hasThreshold && items.length > 0 && (
              <div className="bg-sand-light/90 px-5 py-3.5 border-b border-olive/10">
                <div className="flex items-center gap-2 text-xs font-semibold text-olive-deep mb-2">
                  {remaining > 0 ? (
                    <>
                      <Truck className="h-4 w-4 text-olive shrink-0" />
                      <span>
                        أضف <strong className="tabular-nums text-olive">{fmtYer(remaining)}</strong> للحصول على شحن مجاني
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-olive shrink-0" />
                      <span className="text-olive font-bold">طلبك مؤهل للشحن المجاني</span>
                    </>
                  )}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-sand-border/45">
                  <div
                    className="h-full rounded-full bg-olive transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Items list */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12 px-4">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sand-white border border-olive/12 text-olive/60 shadow-xs">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <p className="text-base font-bold text-olive-deep">سلتك فارغة حالياً</p>
                  <p className="mt-1.5 text-sm text-ink-soft max-w-xs leading-relaxed">
                    تصفح تشكيلة {settings.storeNameAr} وأضف ما يعجبك إلى سلتك.
                  </p>
                  <Link
                    to="/products"
                    onClick={closeDrawer}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-sun"
                  >
                    تصفح المنتجات
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map((item) => (
                    <li
                      key={item.key}
                      className="flex gap-3.5 rounded-2xl bg-sand-white p-3.5 border border-olive/12 shadow-xs"
                    >
                      <Link
                        to={`/products/${item.slug}`}
                        onClick={closeDrawer}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sand-light border border-olive/10"
                      >
                        {item.imageUrl ? (
                          <img src={apiUrl(item.imageUrl)} alt={item.nameAr} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-olive/40">
                            <ShoppingBag className="h-6 w-6" />
                          </div>
                        )}
                      </Link>
                      <div className="flex flex-1 flex-col min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/products/${item.slug}`}
                            onClick={closeDrawer}
                            className="text-sm font-bold text-olive-deep line-clamp-2 hover:text-olive leading-snug"
                          >
                            {item.nameAr}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-soft/60 hover:bg-rose-50 hover:text-rose-700 cursor-pointer shrink-0"
                            aria-label="حذف المنتج"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {item.variantLabelAr && (
                          <span className="mt-1 inline-block w-fit rounded-md bg-olive/8 px-2 py-0.5 text-[11px] text-olive font-semibold">
                            {item.variantLabelAr}
                          </span>
                        )}
                        <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-xl bg-sand-light/90 border border-olive/15">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="p-1.5 text-olive-deep hover:bg-sand-soft rounded-r-xl cursor-pointer"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                              className="p-1.5 text-olive-deep hover:bg-sand-soft rounded-l-xl disabled:opacity-40 cursor-pointer"
                              aria-label="زيادة الكمية"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="text-left">
                            <div className="text-sm font-bold text-olive-deep tabular-nums">
                              {fmtYer(item.unitPriceYer * item.quantity)}
                            </div>
                            {settings.showSarEquivalent && (
                              <div className="text-[11px] font-semibold text-olive tabular-nums">
                                ≈ {fmtYerAsSar(item.unitPriceYer * item.quantity)}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-olive/15 bg-sand-white px-5 py-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink-soft">المجموع الفرعي</span>
                  <div className="text-left">
                    <div className="text-lg font-extrabold text-olive-deep tabular-nums">{fmtYer(subtotalYer)}</div>
                    {settings.showSarEquivalent && (
                      <div className="text-xs font-semibold text-olive tabular-nums">
                        ≈ {fmtYerAsSar(subtotalYer)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/cart"
                    onClick={closeDrawer}
                    className="inline-flex items-center justify-center rounded-xl py-2.5 text-sm btn-outline-olive"
                  >
                    عرض السلة
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={closeDrawer}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm btn-sun"
                  >
                    إتمام الطلب
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
