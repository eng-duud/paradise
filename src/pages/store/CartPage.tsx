import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ArrowLeft, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '../../store/cartStore';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { apiUrl } from '../../lib/api';
import { usePageSeo } from '../../lib/seo';

export function CartPage() {
  const { items, updateQuantity, removeItem, getSubtotalYer, syncWithServer } = useCartStore();
  const { settings, fmtYer, fmtYerAsSar } = useSiteConfig();
  usePageSeo({
    title: `سلة التسوق | ${settings.storeNameAr}`,
    description: `سلة التسوق في ${settings.storeNameAr}`,
    canonicalPath: '/cart',
    noIndex: true,
  });
  const subtotalYer = getSubtotalYer();
  const totalPieces = items.reduce((sum, i) => sum + i.quantity, 0);

  const threshold = settings.freeShippingThresholdYer;
  const qualifiesFree = threshold !== null && threshold > 0 && subtotalYer >= threshold;

  useEffect(() => {
    if (items.length === 0) return;
    void syncWithServer().then((res) => {
      if (res.removedCount > 0) {
        toast.warning(`تمت إزالة ${res.removedCount} منتج غير متوفر حالياً من السلة`);
      } else if (res.adjustedCount > 0 || res.priceChangedCount > 0) {
        toast.info('تم تحديث الأسعار أو الكميات المتاحة في السلة');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:py-20 text-center">
        <div className="surface-clean rounded-2xl p-10 sm:p-14 space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive/8 text-olive">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-olive-deep">سلة التسوق فارغة</h1>
            <p className="text-sm text-ink-soft max-w-sm mx-auto leading-relaxed">
              أضف منتجاتك المفضلة من {settings.storeNameAr} للمتابعة إلى إتمام الطلب.
            </p>
          </div>
          <Link to="/products" className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm btn-olive">
            تصفح المنتجات
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-olive-deep tracking-tight">سلة التسوق</h1>
          <span className="text-xs font-medium text-ink-soft/75 tabular-nums">
            {totalPieces} قطعة
          </span>
        </div>
        <Link
          to="/products"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-olive hover:text-olive-deep"
        >
          <ArrowRight className="h-4 w-4" />
          متابعة التسوق
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-12 items-start">
        {/* Items List */}
        <div className="lg:col-span-8 space-y-3">
          {items.map((item) => (
            <div
              key={item.key}
              className="surface-clean rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <Link
                to={`/products/${item.slug}`}
                className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-sand-frame"
              >
                {item.imageUrl ? (
                  <img src={apiUrl(item.imageUrl)} alt={item.nameAr} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-olive/35">
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                )}
              </Link>

              <div className="flex-1 min-w-0 space-y-1">
                <Link
                  to={`/products/${item.slug}`}
                  className="text-base font-semibold text-olive-deep hover:text-olive line-clamp-2 leading-snug"
                >
                  {item.nameAr}
                </Link>
                {item.variantLabelAr && (
                  <p className="text-xs text-ink-soft/75">{item.variantLabelAr}</p>
                )}
                <div className="text-xs text-ink-soft/75 tabular-nums pt-0.5">
                  {fmtYer(item.unitPriceYer)}
                  {settings.showSarEquivalent && ` (≈ ${fmtYerAsSar(item.unitPriceYer)})`}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-olive/10">
                <div className="inline-flex items-center rounded-xl bg-sand-frame/70 border border-olive/10">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.key, item.quantity - 1)}
                    aria-label="إنقاص الكمية"
                    className="p-2 text-olive-deep hover:bg-sand-soft rounded-r-xl cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-9 text-center text-sm font-semibold tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    disabled={item.quantity >= item.maxStock}
                    onClick={() => updateQuantity(item.key, item.quantity + 1)}
                    aria-label="زيادة الكمية"
                    className="p-2 text-olive-deep hover:bg-sand-soft rounded-l-xl disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="text-left min-w-[100px]">
                  <div className="text-base font-bold text-olive-deep tabular-nums">
                    {fmtYer(item.unitPriceYer * item.quantity)}
                  </div>
                  {settings.showSarEquivalent && (
                    <div className="text-xs text-ink-soft/75 tabular-nums">
                      ≈ {fmtYerAsSar(item.unitPriceYer * item.quantity)}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.key)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft/55 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  aria-label="حذف المنتج"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Sticky Order Summary */}
        <aside className="lg:col-span-4">
          <div className="surface-clean rounded-2xl p-6 space-y-5 sticky top-24">
            <h2 className="text-lg font-bold text-olive-deep">ملخص السلة</h2>
            <div className="space-y-3 text-sm border-y border-olive/10 py-4">
              <div className="flex items-center justify-between">
                <span className="text-ink-soft">المجموع الفرعي ({totalPieces} قطعة)</span>
                <span className="font-bold text-olive-deep tabular-nums">{fmtYer(subtotalYer)}</span>
              </div>
              {settings.showSarEquivalent && (
                <div className="flex items-center justify-between">
                  <span className="text-ink-soft">ما يعادله بالسعودي</span>
                  <span className="font-medium text-ink-soft tabular-nums">≈ {fmtYerAsSar(subtotalYer)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-ink-soft pt-1">
                <span>الشحن</span>
                <span className="font-semibold text-olive-deep">
                  {qualifiesFree ? 'مجاني' : 'يُحسب عند اختيار المدينة'}
                </span>
              </div>
            </div>
            <Link
              to="/checkout"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm btn-sun"
            >
              متابعة إتمام الطلب
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
