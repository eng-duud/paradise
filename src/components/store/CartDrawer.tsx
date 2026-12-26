import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowLeft } from 'lucide-react';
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
            className="fixed inset-0 z-50 bg-olive-deep/40 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            className="fixed inset-y-0 left-0 z-50 flex w-full max-w-md flex-col bg-sand-white border-r border-olive/12"
            aria-label="سلة التسوق"
            role="dialog"
            aria-modal="true"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-olive/10 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-olive-deep leading-tight">سلة التسوق</h2>
                <p className="text-xs text-ink-soft/75 tabular-nums mt-0.5">{totalPieces} قطعة</p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-olive-deep hover:bg-olive/8 cursor-pointer"
                aria-label="إغلاق السلة"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Items list */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center py-12 px-4">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-olive/8 text-olive/60">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <p className="text-base font-bold text-olive-deep">سلتك فارغة حالياً</p>
                  <p className="mt-1.5 text-sm text-ink-soft max-w-xs leading-relaxed">
                    تصفح تشكيلة {settings.storeNameAr} وأضف ما يعجبك إلى سلتك.
                  </p>
                  <Link
                    to="/products"
                    onClick={closeDrawer}
                    className="mt-6 inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-olive"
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
                      className="flex gap-3.5 rounded-2xl bg-white p-3 border border-olive/10"
                    >
                      <Link
                        to={`/products/${item.slug}`}
                        onClick={closeDrawer}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sand-frame"
                      >
                        {item.imageUrl ? (
                          <img src={apiUrl(item.imageUrl)} alt={item.nameAr} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-olive/35">
                            <ShoppingBag className="h-6 w-6" />
                          </div>
                        )}
                      </Link>
                      <div className="flex flex-1 flex-col min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/products/${item.slug}`}
                            onClick={closeDrawer}
                            className="text-sm font-semibold text-olive-deep line-clamp-2 hover:text-olive leading-snug"
                          >
                            {item.nameAr}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-soft/55 hover:bg-rose-50 hover:text-rose-700 cursor-pointer shrink-0"
                            aria-label="حذف المنتج"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        {item.variantLabelAr && (
                          <span className="mt-1 text-[11px] text-ink-soft/75">
                            {item.variantLabelAr}
                          </span>
                        )}
                        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-lg bg-sand-frame/80 border border-olive/10">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="p-1.5 text-olive-deep hover:bg-sand-soft rounded-r-lg cursor-pointer"
                              aria-label="إنقاص الكمية"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              disabled={item.quantity >= item.maxStock}
                              className="p-1.5 text-olive-deep hover:bg-sand-soft rounded-l-lg disabled:opacity-40 cursor-pointer"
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
                              <div className="text-[11px] text-ink-soft/75 tabular-nums">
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
              <div className="border-t border-olive/12 bg-white px-5 py-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-ink-soft">المجموع الفرعي</span>
                  <div className="text-left">
                    <div className="text-lg font-extrabold text-olive-deep tabular-nums">{fmtYer(subtotalYer)}</div>
                    {settings.showSarEquivalent && (
                      <div className="text-xs text-ink-soft/75 tabular-nums">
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
