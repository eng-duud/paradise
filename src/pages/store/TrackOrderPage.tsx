import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PackageSearch, UploadCloud, AlertTriangle, CheckCircle2, Clock, Lock, FileText } from 'lucide-react';
import { ORDER_STATUS_DESCRIPTIONS, ORDER_STATUS_LABELS, RECEIPT_STATUS_LABELS, type OrderStatus } from '@paradise/shared';
import { toast } from 'sonner';
import { ApiError, apiFetch, type OrderDTO } from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useAuth } from '../../context/AuthContext';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge';
import { usePageSeo } from '../../lib/seo';

const PROGRESS_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'PENDING_PAYMENT_REVIEW', label: 'مراجعة الدفع' },
  { status: 'CONFIRMED', label: 'تأكيد الطلب' },
  { status: 'PREPARING', label: 'قيد التجهيز' },
  { status: 'SHIPPED', label: 'تم الشحن' },
  { status: 'DELIVERED', label: 'تم التوصيل' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'RECEIPT_REJECTED_RETRY') return 0;
  return PROGRESS_STEPS.findIndex((s) => s.status === status);
}

export function TrackOrderPage() {
  const [searchParams] = useSearchParams();
  const { settings, fmtYer, fmtSar } = useSiteConfig();
  usePageSeo({
    title: `تتبع الطلب | ${settings.storeNameAr}`,
    description: `تتبع حالة طلبك في ${settings.storeNameAr}`,
    canonicalPath: '/track-order',
    noIndex: true,
  });
  const { user, isLoading: authLoading, isActiveUser, isPendingApproval } = useAuth();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') ?? '');
  const [order, setOrder] = useState<OrderDTO | null>(null);
  const [loading, setLoading] = useState(false);

  // Re-upload receipt state
  const [newFile, setNewFile] = useState<File | null>(null);
  const [senderName, setSenderName] = useState('');
  const [transferRef, setTransferRef] = useState('');
  const [uploading, setUploading] = useState(false);

  const performLookup = async (ordNo: string) => {
    if (!ordNo.trim() || !user || !isActiveUser) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ order: OrderDTO }>('/api/orders/track', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: ordNo.trim() }),
      });
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      toast.error(err instanceof ApiError ? err.message : 'لم يتم العثور على الطلب');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const o = searchParams.get('order');
    if (o && user && isActiveUser) {
      void performLookup(o);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isActiveUser]);

  const handleSubmitLookup = (e: React.FormEvent) => {
    e.preventDefault();
    void performLookup(orderNumber);
  };

  const handleSelectFile = (file: File | null) => {
    if (!file) {
      setNewFile(null);
      return;
    }
    if (file.size > Math.floor(3.8 * 1024 * 1024)) {
      toast.error('حجم صورة الإيصال يجب ألا يتجاوز 3.8 ميجابايت');
      return;
    }
    setNewFile(file);
  };

  const handleReupload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !newFile) {
      toast.error('يرجى اختيار صورة الإيصال الجديد');
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.set('senderName', senderName.trim());
      form.set('transferReference', transferRef.trim());
      form.set('receipt', newFile);

      const res = await apiFetch<{ order: OrderDTO }>(`/api/orders/${order.orderNumber}/receipt`, {
        method: 'POST',
        body: form,
      });
      setOrder(res.order);
      setNewFile(null);
      setSenderName('');
      setTransferRef('');
      toast.success('تم إعادة رفع الإيصال بنجاح، وهو الآن قيد المراجعة');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر إعادة رفع الإيصال');
    } finally {
      setUploading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-64 rounded-[2rem] skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-sun shadow-xs">
            <Lock className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-olive-deep">تتبع الطلب</h1>
            <p className="text-sm text-ink-soft">سجّل دخولك لمتابعة حالة طلباتك وتحديثات التوصيل.</p>
          </div>
          <Link to="/auth?redirect=/track-order" className="inline-flex rounded-xl px-6 py-3 text-sm btn-sun">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  if (isPendingApproval) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="surface-plinth rounded-[2rem] p-8 sm:p-10 space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 border border-amber-300 text-amber-800">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-olive-deep">بانتظار التفعيل</h1>
            <p className="text-sm text-ink-soft">فعّل حسابك أولاً لتتمكن من تتبع طلباتك.</p>
          </div>
          <Link to="/activate-account?redirect=/track-order" className="inline-flex rounded-xl px-6 py-3 text-sm btn-sun">
            تفعيل الحساب
          </Link>
        </div>
      </div>
    );
  }

  const latestRejectedReceipt = order?.receipts.find((r) => r.status === 'REJECTED_RETRY' || r.status === 'REJECTED_FINAL');
  const activeStepIdx = order ? getStepIndex(order.status) : -1;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-10 sm:px-6 space-y-8">
      {/* Search Plinth */}
      <div className="surface-plinth rounded-[2rem] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-olive text-sun shadow-xs">
            <PackageSearch className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-olive-deep">تتبع الطلب</h1>
            <p className="text-xs sm:text-sm text-ink-soft mt-0.5">أدخل رقم الطلب للاطلاع على حالته ومراحل التجهيز</p>
          </div>
        </div>

        <form onSubmit={handleSubmitLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-9">
            <input
              required
              dir="ltr"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="PRD-20261224-XXXXXX"
              aria-label="رقم الطلب"
              className="input-paradise text-right font-latin"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 rounded-xl px-4 py-3 text-sm btn-sun cursor-pointer"
          >
            {loading ? 'جاري البحث...' : 'بحث عن الطلب'}
          </button>
        </form>
      </div>

      {order && (
        <div className="space-y-6">
          {/* Status Overview Card */}
          <div className="surface-glass rounded-[1.75rem] p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-ink-soft">رقم الطلب</p>
                <p className="font-latin text-xl sm:text-2xl font-extrabold text-olive-deep">{order.orderNumber}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <OrderStatusBadge status={order.status} />
                <Link
                  to={`/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-olive-deep bg-sand-white border border-olive/18 hover:border-olive hover:bg-sun-soft"
                >
                  <FileText className="h-3.5 w-3.5 text-olive" />
                  الفاتورة / PDF
                </Link>
              </div>
            </div>

            {/* Visual Order Lifecycle Progress Bar */}
            {order.status !== 'CANCELLED' && (
              <div className="rounded-2xl bg-sand-white/85 border border-olive/12 p-4 sm:p-5">
                <ol className="grid grid-cols-5 gap-2">
                  {PROGRESS_STEPS.map((step, idx) => {
                    const reached = activeStepIdx >= idx;
                    const current = activeStepIdx === idx;
                    return (
                      <li key={step.status} className="flex flex-col items-center text-center gap-2">
                        <div className="flex w-full items-center justify-center">
                          <span
                            className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full text-xs font-extrabold tabular-nums transition-colors ${
                              reached
                                ? current
                                  ? 'bg-sun text-ink-deep ring-4 ring-sun/35'
                                  : 'bg-olive text-sand-white'
                                : 'bg-sand-light text-ink-soft/60 border border-olive/15'
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] sm:text-xs font-bold leading-tight ${
                            reached ? 'text-olive-deep' : 'text-ink-soft/60'
                          }`}
                        >
                          {step.label}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            <div className="rounded-xl bg-sand-white/85 border border-olive/14 p-4 text-sm text-ink-soft flex items-start gap-2.5 leading-relaxed">
              {order.status === 'RECEIPT_REJECTED_RETRY' ? (
                <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              ) : order.status === 'DELIVERED' || order.status === 'CONFIRMED' ? (
                <CheckCircle2 className="h-5 w-5 text-olive shrink-0 mt-0.5" />
              ) : (
                <Clock className="h-5 w-5 text-olive shrink-0 mt-0.5" />
              )}
              <span>{ORDER_STATUS_DESCRIPTIONS[order.status]}</span>
            </div>

            {/* Re-upload Receipt UI when Admin requested retry */}
            {order.status === 'RECEIPT_REJECTED_RETRY' && (
              <form
                onSubmit={handleReupload}
                className="rounded-2xl bg-amber-50 border-2 border-amber-400/70 p-5 space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-amber-950">مطلوب إعادة رفع إيصال التحويل</h3>
                  {latestRejectedReceipt?.rejectionReason && (
                    <p className="mt-1 text-sm text-amber-900">
                      <strong>سبب الرفض:</strong> {latestRejectedReceipt.rejectionReason}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="اسم المرسل (اختياري)"
                    className="input-paradise"
                  />
                  <input
                    dir="ltr"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                    placeholder="رقم العملية (اختياري)"
                    className="input-paradise text-right tabular-nums"
                  />
                </div>

                <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-500/60 bg-white/85 p-5 cursor-pointer hover:bg-white">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                  <UploadCloud className="h-6 w-6 text-amber-700 mb-1" />
                  <span className="text-sm font-bold text-amber-950 text-center">
                    {newFile ? newFile.name : 'اضغط لاختيار صورة الإيصال الجديد (حد أقصى 5 ميجابايت)'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={uploading || !newFile}
                  className="rounded-xl px-6 py-2.5 text-sm btn-sun disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? 'جاري الرفع...' : 'إرسال الإيصال الجديد'}
                </button>
              </form>
            )}

            {/* 4-Column Order Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-sm">
              <div className="rounded-xl bg-sand-white/85 border border-olive/10 p-3.5">
                <span className="text-xs text-ink-soft block mb-0.5">الإجمالي باليمني</span>
                <span className="font-extrabold text-olive-deep tabular-nums">{fmtYer(order.totalYer)}</span>
              </div>
              <div className="rounded-xl bg-sand-white/85 border border-olive/10 p-3.5">
                <span className="text-xs text-ink-soft block mb-0.5">المقابل بالسعودي</span>
                <span className="font-extrabold text-olive tabular-nums">
                  {fmtSar(order.totalSarSnapshot, order.sarRoundingModeSnapshot)}
                </span>
              </div>
              <div className="rounded-xl bg-sand-white/85 border border-olive/10 p-3.5">
                <span className="text-xs text-ink-soft block mb-0.5">سعر الصرف المثبّت</span>
                <span className="font-bold text-olive-deep tabular-nums">{order.exchangeRateSnapshot} ر.ي</span>
              </div>
              <div className="rounded-xl bg-sand-white/85 border border-olive/10 p-3.5">
                <span className="text-xs text-ink-soft block mb-0.5">المدينة</span>
                <span className="font-bold text-olive-deep truncate block">{order.cityNameSnapshot}</span>
              </div>
            </div>
          </div>

          {/* 2-Column Items & Status Timeline Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="surface-glass rounded-[1.75rem] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-olive-deep">عناصر الطلب</h2>
                <span className="text-xs font-bold text-olive tabular-nums">{order.items.length} عناصر</span>
              </div>
              <ul className="divide-y divide-olive/10 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="py-3 flex justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-olive-deep leading-snug">{item.productNameAr}</p>
                      <p className="text-xs text-ink-soft tabular-nums mt-0.5">
                        {item.variantLabelAr ? `${item.variantLabelAr} • ` : ''}الكمية: {item.quantity}
                      </p>
                    </div>
                    <span className="font-bold text-olive-deep tabular-nums shrink-0">{fmtYer(item.lineTotalYer)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="surface-glass rounded-[1.75rem] p-6 space-y-4">
              <h2 className="font-extrabold text-olive-deep">سجل التحديثات</h2>
              <ol className="space-y-4 text-sm relative">
                {order.statusHistory.map((h) => (
                  <li key={h.id} className="relative border-r-2 border-olive/35 pr-4 space-y-0.5">
                    <span
                      className="absolute -right-[5px] top-1.5 h-2 w-2 rounded-full bg-olive ring-4 ring-sand-card"
                      aria-hidden="true"
                    />
                    <div className="font-bold text-olive-deep">{ORDER_STATUS_LABELS[h.toStatus]}</div>
                    {h.note && <div className="text-xs text-ink-soft leading-relaxed">{h.note}</div>}
                    <div className="text-[11px] text-ink-soft/75 tabular-nums">
                      {new Date(h.createdAt).toLocaleString('ar-YE')}
                    </div>
                  </li>
                ))}
              </ol>

              {order.receipts.length > 0 && (
                <div className="pt-4 border-t border-olive/12 space-y-2">
                  <h3 className="text-xs font-bold text-olive">محاولات رفع الإيصال ({order.receipts.length})</h3>
                  {order.receipts.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between text-xs bg-sand-white/85 border border-olive/10 rounded-xl px-3.5 py-2.5"
                    >
                      <span className="font-semibold text-olive-deep">{RECEIPT_STATUS_LABELS[r.status]}</span>
                      <span className="tabular-nums text-ink-soft">{new Date(r.uploadedAt).toLocaleDateString('ar-YE')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
