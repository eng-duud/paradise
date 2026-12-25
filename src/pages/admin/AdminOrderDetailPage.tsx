import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  RefreshCcw,
  XCircle,
  ZoomIn,
  X,
  Lock,
  User,
  MapPin,
  Phone,
  Package,
  Receipt,
  History,
} from 'lucide-react';
import {
  ALLOWED_STATUS_TRANSITIONS,
  ORDER_STATUS_LABELS,
  RECEIPT_STATUS_LABELS,
  type OrderStatus,
} from '@paradise/shared';
import { toast } from 'sonner';
import { ApiError, apiFetch, apiUrl, type OrderDTO } from '../../lib/api';
import { adminPath } from '../../lib/adminPath';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge';

export function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { fmtYer, fmtSar } = useSiteConfig();
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery<{ order: OrderDTO }>({
    queryKey: ['admin-order', id],
    queryFn: () => apiFetch(`/api/admin/orders/${id}`),
    enabled: Boolean(id),
  });

  const [rejectionReason, setRejectionReason] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoomUrl, setZoomUrl] = useState<string | null>(null);

  const order = data?.order;

  const invalidate = async () => {
    await Promise.all([
      refetch(),
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] }),
    ]);
  };

  const handleReviewReceipt = async (decision: 'APPROVE' | 'REJECT_RETRY' | 'REJECT_FINAL') => {
    if (!order) return;
    if (decision !== 'APPROVE' && rejectionReason.trim().length < 4) {
      toast.error('يرجى كتابة سبب الرفض بوضوح ليظهر للعميل');
      return;
    }
    if (decision === 'REJECT_FINAL' && !window.confirm('سيتم إلغاء الطلب نهائياً وإعادة الكميات للمخزون. هل أنت متأكد؟')) {
      return;
    }

    setBusy(true);
    try {
      await apiFetch(`/api/admin/orders/${order.id}/review-receipt`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          rejectionReason: rejectionReason.trim(),
          adminNote: adminNote.trim(),
        }),
      });
      setRejectionReason('');
      setAdminNote('');
      await invalidate();
      toast.success(
        decision === 'APPROVE'
          ? 'تم قبول الإيصال وتأكيد الطلب'
          : decision === 'REJECT_RETRY'
            ? 'تم طلب إعادة رفع إيصال جديد من العميل'
            : 'تم رفض الإيصال وإلغاء الطلب وإرجاع المخزون'
      );
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر تنفيذ الإجراء');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (nextStatus: OrderStatus) => {
    if (!order) return;
    if (nextStatus === 'CANCELLED' && !window.confirm('هل تريد إلغاء الطلب وإعادة المخزون؟')) return;
    setBusy(true);
    try {
      await apiFetch(`/api/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, note: adminNote.trim() }),
      });
      setAdminNote('');
      await invalidate();
      toast.success(`تم تحديث حالة الطلب إلى: ${ORDER_STATUS_LABELS[nextStatus]}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'تعذر تحديث الحالة');
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-16 animate-pulse rounded-2xl bg-sand-card" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 animate-pulse rounded-3xl bg-sand-card" />
          <div className="lg:col-span-5 h-96 animate-pulse rounded-3xl bg-sand-card" />
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="surface-glass rounded-[1.75rem] text-center py-16 px-6 space-y-4">
        <p className="text-lg font-bold text-olive-deep">الطلب غير موجود</p>
        <Link to={adminPath('orders')} className="inline-flex rounded-xl px-5 py-2.5 text-sm btn-sun">
          العودة للطلبات
        </Link>
      </div>
    );
  }

  const nextTransitions = ALLOWED_STATUS_TRANSITIONS[order.status].filter(
    (s) => s !== 'PENDING_PAYMENT_REVIEW' && s !== 'RECEIPT_REJECTED_RETRY'
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Link
            to={adminPath('orders')}
            aria-label="العودة إلى الطلبات"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-sand-white/90 border border-olive/18 hover:border-olive text-olive-deep shadow-xs"
          >
            <ArrowRight className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-latin text-2xl sm:text-3xl font-bold text-olive-deep tracking-tight">
                {order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="text-xs text-ink-soft mt-0.5 tabular-nums">
              أُنشئ في: {new Date(order.createdAt).toLocaleString('ar-YE')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {order.stockRestored && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3.5 py-1.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-3.5 w-3.5" />
              تمت إعادة الكميات للمخزون
            </span>
          )}
          <Link
            to={`/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm btn-sun"
          >
            <Receipt className="h-4 w-4" />
            الفاتورة / PDF
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Receipts & Decision Panel + Items */}
        <div className="lg:col-span-7 space-y-6">
          <section className="surface-plinth rounded-[1.75rem] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-olive/12 pb-3.5">
              <h2 className="text-base sm:text-lg font-bold text-olive-deep flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-olive text-sun">
                  <Lock className="h-4 w-4" />
                </span>
                إيصالات الدفع الخاصة (روابط موقّعة مؤقتة)
              </h2>
              <span className="rounded-full bg-olive/12 px-2.5 py-0.5 text-xs font-bold text-olive-deep tabular-nums">
                {order.receipts.length} إيصال
              </span>
            </div>

            {order.receipts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-olive/20 bg-sand-white/60 py-8 text-center text-xs text-ink-soft">
                لا توجد إيصالات مرفوعة لهذا الطلب بعد.
              </div>
            ) : (
              <div className="space-y-4">
                {order.receipts.map((receipt, idx) => (
                  <div
                    key={receipt.id}
                    className="rounded-2xl bg-sand-white border border-olive/15 p-4 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-olive/10 pb-2.5">
                      <span className="font-bold text-olive-deep">
                        إيصال #{order.receipts.length - idx} — {RECEIPT_STATUS_LABELS[receipt.status]}
                      </span>
                      <span className="text-ink-soft tabular-nums">
                        {new Date(receipt.uploadedAt).toLocaleString('ar-YE')}
                      </span>
                    </div>

                    {(receipt.senderName || receipt.transferReference) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-sand-light/65 px-3 py-2 text-xs text-ink-soft">
                        {receipt.senderName && (
                          <div>
                            اسم المرسل: <strong className="text-olive-deep">{receipt.senderName}</strong>
                          </div>
                        )}
                        {receipt.transferReference && (
                          <div>
                            رقم العملية:{' '}
                            <strong className="font-latin text-olive-deep">{receipt.transferReference}</strong>
                          </div>
                        )}
                      </div>
                    )}

                    {receipt.signedUrl && (
                      <div className="relative group">
                        <img
                          src={apiUrl(receipt.signedUrl)}
                          alt="إيصال التحويل"
                          onClick={() => setZoomUrl(apiUrl(receipt.signedUrl!))}
                          className="max-h-72 w-full object-contain rounded-xl bg-sand-light border border-sand-border/50 cursor-zoom-in"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomUrl(apiUrl(receipt.signedUrl!))}
                          className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-xl bg-olive-deep/90 hover:bg-olive-deep px-3 py-1.5 text-xs font-bold text-sand-white shadow-sm cursor-pointer"
                        >
                          <ZoomIn className="h-3.5 w-3.5 text-sun" />
                          تكبير
                        </button>
                      </div>
                    )}

                    {receipt.rejectionReason && (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-900">
                        <strong>سبب الرفض:</strong> {receipt.rejectionReason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {order.status === 'PENDING_PAYMENT_REVIEW' && (
              <div className="border-t border-olive/15 pt-5 space-y-3.5">
                <h3 className="text-sm font-bold text-olive-deep">اتخاذ قرار مراجعة الإيصال</h3>
                <div className="space-y-2.5">
                  <textarea
                    rows={2}
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="سبب الرفض (مطلوب عند الرفض أو طلب إعادة رفع الإيصال)..."
                    className="input-paradise text-sm"
                  />
                  <input
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="ملاحظة داخلية للإدارة (اختياري)"
                    className="input-paradise text-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReviewReceipt('APPROVE')}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm btn-sun cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    قبول الإيصال وتأكيد الطلب
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReviewReceipt('REJECT_RETRY')}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm bg-amber-200 text-amber-950 font-bold hover:bg-amber-300 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCcw className="h-4 w-4" />
                    طلب إعادة رفع
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReviewReceipt('REJECT_FINAL')}
                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm bg-rose-100 text-rose-900 font-bold hover:bg-rose-200 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="h-4 w-4" />
                    رفض نهائي وإلغاء
                  </button>
                </div>
              </div>
            )}

            {order.status !== 'PENDING_PAYMENT_REVIEW' && nextTransitions.length > 0 && (
              <div className="border-t border-olive/15 pt-5 space-y-3">
                <h3 className="text-sm font-bold text-olive-deep">تحديث مرحلة الطلب</h3>
                <input
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="ملاحظة مرافقة للتحديث (اختياري)"
                  className="input-paradise text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  {nextTransitions.map((next) => (
                    <button
                      key={next}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleStatusChange(next)}
                      className={`rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50 ${
                        next === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-900 hover:bg-rose-200'
                          : 'btn-olive'
                      }`}
                    >
                      تحويل إلى: {ORDER_STATUS_LABELS[next]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Items */}
          <section className="surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-olive/10 pb-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-olive/12 text-olive-deep">
                  <Package className="h-4 w-4" />
                </span>
                <h2 className="text-base sm:text-lg font-bold text-olive-deep">المنتجات المطلوبة</h2>
              </div>
              <span className="text-xs font-bold text-ink-soft tabular-nums">
                {order.items.length} صنف
              </span>
            </div>

            <ul className="divide-y divide-olive/10 text-sm">
              {order.items.map((item) => (
                <li key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-bold text-olive-deep">{item.productNameAr}</p>
                    <p className="text-xs text-ink-soft mt-0.5 tabular-nums">
                      {item.variantLabelAr ? `${item.variantLabelAr} • ` : ''}
                      {fmtYer(item.unitPriceYer)} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div className="font-bold text-olive-deep">{fmtYer(item.lineTotalYer)}</div>
                    <div className="text-xs text-olive font-semibold">
                      {fmtSar(item.lineTotalSar, order.sarRoundingModeSnapshot)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Customer, Financial Snapshot & Audit History */}
        <div className="lg:col-span-5 space-y-6">
          <section className="surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-4 text-sm">
            <div className="flex items-center gap-2 border-b border-olive/10 pb-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-olive/12 text-olive-deep">
                <User className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-olive-deep">بيانات العميل والشحن</h2>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-ink-soft shrink-0">الاسم</dt>
                <dd className="font-bold text-olive-deep text-left">{order.customerName}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-ink-soft shrink-0 inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-olive/70" />
                  الهاتف
                </dt>
                <dd dir="ltr" className="font-latin font-bold text-olive-deep tabular-nums">
                  {order.customerPhone}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-ink-soft shrink-0 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-olive/70" />
                  المدينة
                </dt>
                <dd className="font-bold text-olive-deep text-left">{order.cityNameSnapshot}</dd>
              </div>
              <div className="rounded-xl bg-sand-white/80 border border-olive/12 p-3 space-y-1">
                <dt className="text-xs font-bold text-ink-soft">تفاصيل العنوان</dt>
                <dd className="text-xs text-olive-deep leading-relaxed">{order.addressDetails}</dd>
              </div>
              {order.customerNotes && (
                <div className="rounded-xl bg-sun/20 border border-sun-hover/40 p-3 space-y-1">
                  <dt className="text-xs font-bold text-ink-deep">ملاحظات العميل</dt>
                  <dd className="text-xs text-olive-deep leading-relaxed">{order.customerNotes}</dd>
                </div>
              )}
            </dl>
          </section>

          <section className="surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-3 text-sm">
            <div className="flex items-center gap-2 border-b border-olive/10 pb-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sun text-ink-deep">
                <Receipt className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-olive-deep">اللقطة المالية المثبّتة</h2>
            </div>

            <div className="space-y-2.5">
              <div className="flex justify-between gap-3">
                <span className="text-ink-soft">طريقة الدفع</span>
                <strong className="text-olive-deep text-left">
                  {order.paymentMethodNameSnapshot} ({order.paymentCurrencySnapshot})
                </strong>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-soft">المجموع الفرعي</span>
                <span className="font-bold text-olive-deep tabular-nums">{fmtYer(order.subtotalYer)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-ink-soft">رسوم الشحن</span>
                <span className="font-bold text-olive-deep tabular-nums">{fmtYer(order.shippingFeeYer)}</span>
              </div>
              <div className="flex justify-between gap-3 border-t border-olive/15 pt-3 text-base font-bold text-olive-deep">
                <span>الإجمالي (يمني)</span>
                <span className="tabular-nums">{fmtYer(order.totalYer)}</span>
              </div>
              <div className="flex justify-between items-center rounded-xl bg-olive text-sand-white px-4 py-3 font-bold shadow-xs">
                <span>المقابل (سعودي مثبّت)</span>
                <span className="text-sun text-base tabular-nums">
                  {fmtSar(order.totalSarSnapshot, order.sarRoundingModeSnapshot)}
                </span>
              </div>
              <p className="text-[11px] text-ink-soft text-center tabular-nums pt-0.5">
                سعر الصرف وقت الطلب: 1 ر.س = {order.exchangeRateSnapshot} ر.ي
              </p>
            </div>
          </section>

          <section className="surface-glass rounded-[1.75rem] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-olive/10 pb-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-olive/12 text-olive-deep">
                <History className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-olive-deep">سجل الحالات</h2>
            </div>

            <ol className="relative border-r-2 border-olive/25 pr-4 space-y-4 text-xs mr-1.5">
              {order.statusHistory.map((h, idx) => (
                <li key={h.id} className="relative space-y-0.5">
                  <span
                    aria-hidden="true"
                    className={`absolute -right-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-sand-card ${
                      idx === 0 ? 'bg-sun ring-2 ring-olive/30' : 'bg-olive'
                    }`}
                  />
                  <div className="font-bold text-olive-deep">{ORDER_STATUS_LABELS[h.toStatus]}</div>
                  {h.note && <div className="text-ink-soft leading-relaxed">{h.note}</div>}
                  <div className="text-[11px] text-ink-soft/75 tabular-nums">
                    {new Date(h.createdAt).toLocaleString('ar-YE')}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* Receipt Zoom Modal */}
      {zoomUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-olive-deep/85 p-4 backdrop-blur-sm"
          onClick={() => setZoomUrl(null)}
        >
          <button
            type="button"
            onClick={() => setZoomUrl(null)}
            aria-label="إغلاق المعاينة"
            className="absolute top-5 left-5 flex h-10 w-10 items-center justify-center rounded-full bg-sand-white text-olive-deep shadow-float cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomUrl}
            alt="إيصال مكبر"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-2xl shadow-float object-contain bg-sand-white"
          />
        </div>
      )}
    </div>
  );
}
