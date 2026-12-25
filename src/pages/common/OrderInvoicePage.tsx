import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  Printer,
  ArrowRight,
  Phone,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@paradise/shared';
import { ApiError, apiFetch, apiUrl, type OrderDTO } from '../../lib/api';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { useAuth } from '../../context/AuthContext';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge';

export function OrderInvoicePage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const navigate = useNavigate();
  const { settings, fmtYer, fmtSar } = useSiteConfig();
  const { user, isLoading: authLoading } = useAuth();
  const [qrSvg, setQrSvg] = useState('');

  const { data, isLoading, error } = useQuery<{ order: OrderDTO }>({
    queryKey: ['order-invoice', orderNumber],
    queryFn: () => apiFetch(`/api/orders/${encodeURIComponent(orderNumber ?? '')}/invoice`),
    enabled: Boolean(user && orderNumber),
    retry: false,
  });

  const order = data?.order;

  useEffect(() => {
    if (!order) return;
    const prevTitle = document.title;
    document.title = `فاتورة ${order.orderNumber} | ${settings.storeNameAr}`;
    const trackUrl = `${window.location.origin}/track-order?order=${encodeURIComponent(order.orderNumber)}`;
    void QRCode.toString(trackUrl, {
      type: 'svg',
      margin: 1,
      width: 112,
      color: { dark: '#262818', light: '#FFFFFF' },
    })
      .then((svg) => setQrSvg(svg))
      .catch(() => setQrSvg(''));
    return () => {
      document.title = prevTitle;
    };
  }, [order, settings.storeNameAr]);

  if (authLoading || (user && isLoading)) {
    return (
      <div className="min-h-screen bg-sand-soft flex items-center justify-center p-6">
        <div className="surface-glass rounded-2xl px-8 py-6 text-sm font-bold text-olive-deep">
          جاري تحميل الفاتورة...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-sand-soft flex items-center justify-center p-6">
        <div className="surface-plinth max-w-md w-full rounded-[2rem] p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive text-sun">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-olive-deep">تسجيل الدخول مطلوب</h1>
          <p className="text-sm text-ink-soft">يرجى تسجيل الدخول لعرض وطباعة فاتورة الطلب.</p>
          <Link
            to={`/auth?redirect=${encodeURIComponent(`/orders/${orderNumber ?? ''}/invoice`)}`}
            className="inline-flex rounded-xl px-6 py-3 text-sm btn-sun"
          >
            تسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  if (error || !order) {
    const errMsg =
      error instanceof ApiError
        ? error.message
        : 'تعذّر العثور على الفاتورة المطلوبة.';
    return (
      <div className="min-h-screen bg-sand-soft flex items-center justify-center p-6">
        <div className="surface-plinth max-w-md w-full rounded-[2rem] p-8 text-center space-y-4">
          <h1 className="text-xl font-extrabold text-olive-deep">الفاتورة غير متاحة</h1>
          <p className="text-sm text-ink-soft">{errMsg}</p>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-outline-olive cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
            رجوع
          </button>
        </div>
      </div>
    );
  }

  const issueDate = new Date(order.createdAt).toLocaleString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isPaid = ['CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED'].includes(order.status);

  return (
    <div className="min-h-screen bg-sand-soft py-6 px-4 sm:py-10 print:bg-white print:p-0">
      {/* Top Action Bar (Hidden when printing) */}
      <div className="mx-auto max-w-3xl mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm btn-outline-olive cursor-pointer"
        >
          <ArrowRight className="h-4 w-4" />
          رجوع
        </button>

        <div className="flex items-center gap-2">
          <Link
            to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
            className="rounded-xl px-4 py-2 text-xs sm:text-sm font-bold text-olive-deep bg-sand-white border border-olive/18 hover:border-olive"
          >
            تتبع الطلب
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs sm:text-sm btn-sun cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            طباعة / حفظ PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Branded Invoice Sheet */}
      <article className="invoice-sheet mx-auto max-w-3xl rounded-[1.75rem] bg-white border border-olive/15 shadow-studio overflow-hidden print:max-w-none print:rounded-none print:border-0 print:shadow-none">
        {/* Top Accent Header */}
        <header className="bg-olive text-sand-white px-7 py-7 sm:px-9 sm:py-8 flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            {settings.logoUrl && (
              <img
                src={apiUrl(settings.logoUrl)}
                alt={settings.storeNameAr}
                className="h-14 w-14 rounded-2xl object-cover bg-sand-white border border-white/25"
              />
            )}
            <div className="space-y-1">
              <h1 className="text-2xl font-extrabold tracking-tight">{settings.storeNameAr}</h1>
              <p className="font-latin text-[11px] font-semibold uppercase tracking-[0.22em] text-sun">
                {settings.storeNameEn}
              </p>
              {settings.taglineAr && (
                <p className="text-xs text-sand-light/85 max-w-xs">{settings.taglineAr}</p>
              )}
            </div>
          </div>

          <div className="text-right sm:text-left space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sun text-ink-deep px-3 py-1 text-[11px] font-extrabold">
              فاتورة طلب رسمية
            </div>
            <div className="font-latin text-xl font-extrabold tracking-wide tabular-nums">
              {order.orderNumber}
            </div>
            <div className="text-xs text-sand-light/85">{issueDate}</div>
          </div>
        </header>

        <div className="p-7 sm:p-9 space-y-7">
          {/* Customer / Shipping / Payment Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-6 border-b border-olive/12">
            <div className="rounded-2xl bg-sand-light/65 border border-olive/10 p-4 space-y-1.5 text-sm">
              <div className="text-xs font-extrabold text-olive mb-2">بيانات العميل والتوصيل</div>
              <div className="font-bold text-olive-deep">{order.customerName}</div>
              <div dir="ltr" className="text-xs text-ink-soft text-right tabular-nums">
                {order.customerPhone}
              </div>
              <div className="text-xs text-ink-soft">
                {order.cityNameSnapshot}
                {order.addressDetails ? ` — ${order.addressDetails}` : ''}
              </div>
              {order.customerNotes && (
                <div className="text-[11px] text-ink-soft/90 pt-1">ملاحظات: {order.customerNotes}</div>
              )}
            </div>

            <div className="rounded-2xl bg-sand-light/65 border border-olive/10 p-4 space-y-2 text-sm">
              <div className="text-xs font-extrabold text-olive">ملخص الدفع والحالة</div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-soft">الحالة:</span>
                <OrderStatusBadge status={order.status} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-soft">وسيلة الدفع:</span>
                <span className="font-bold text-olive-deep">{order.paymentMethodNameSnapshot}</span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-soft">حالة السداد:</span>
                <span
                  className={`font-bold ${
                    isPaid
                      ? 'text-emerald-800'
                      : order.status === 'CANCELLED'
                        ? 'text-rose-700'
                        : 'text-amber-800'
                  }`}
                >
                  {isPaid
                    ? 'مدفوع ومؤكّد'
                    : order.status === 'CANCELLED'
                      ? 'ملغي'
                      : ORDER_STATUS_LABELS[order.status]}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-ink-soft border-t border-olive/10 pt-2 tabular-nums">
                <span>سعر الصرف المثبّت:</span>
                <span className="font-bold text-olive-deep">
                  1 {settings.secondaryCurrencyLabel} = {order.exchangeRateSnapshot}{' '}
                  {settings.primaryCurrencyLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-sand-light text-xs font-extrabold text-olive-deep border-y border-olive/15">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">المنتج</th>
                  <th className="py-3 px-3 text-center">الكمية</th>
                  <th className="py-3 px-3 text-left">سعر الوحدة</th>
                  <th className="py-3 px-3 text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-olive/10">
                {order.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-3.5 px-3 text-xs text-ink-soft tabular-nums">{idx + 1}</td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-olive-deep">{item.productNameAr}</div>
                      {item.variantLabelAr && (
                        <div className="text-xs text-ink-soft mt-0.5">{item.variantLabelAr}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold tabular-nums">{item.quantity}</td>
                    <td className="py-3.5 px-3 text-left text-xs text-ink-soft tabular-nums whitespace-nowrap">
                      {fmtYer(item.unitPriceYer)}
                    </td>
                    <td className="py-3.5 px-3 text-left font-bold text-olive-deep tabular-nums whitespace-nowrap">
                      {fmtYer(item.lineTotalYer)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals + QR Verification Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center pt-5 border-t border-olive/15">
            {/* QR Code Block */}
            <div className="sm:col-span-5 flex items-center gap-4 rounded-2xl bg-sand-light/65 border border-olive/12 p-4">
              {qrSvg ? (
                <div
                  className="h-24 w-24 shrink-0 rounded-xl bg-white p-1.5 border border-olive/15 [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : (
                <div className="h-24 w-24 shrink-0 rounded-xl bg-white border border-olive/15" />
              )}
              <div className="space-y-1 text-xs">
                <div className="font-extrabold text-olive-deep flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-olive shrink-0" />
                  تحقّق وتتبع الطلب
                </div>
                <p className="text-[11px] text-ink-soft leading-relaxed">
                  امسح رمز QR لفتح صفحة تتبع الطلب والتحقق من حالة الشحن والتسليم.
                </p>
              </div>
            </div>

            {/* Totals Box */}
            <div className="sm:col-span-7 space-y-2 text-sm">
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>المجموع الفرعي</span>
                <span className="font-bold text-olive-deep tabular-nums">{fmtYer(order.subtotalYer)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>رسوم الشحن ({order.cityNameSnapshot})</span>
                <span className="font-bold text-olive tabular-nums">
                  {order.shippingFeeYer === 0 ? 'مجاني' : fmtYer(order.shippingFeeYer)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-olive/15 text-base font-extrabold text-olive-deep">
                <span>الإجمالي النهائي</span>
                <span className="text-xl tabular-nums">{fmtYer(order.totalYer)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-olive text-sand-white px-4 py-2.5 text-sm">
                <span className="text-xs font-semibold">المقابل بالريال السعودي (مثبّت)</span>
                <span className="font-extrabold text-sun tabular-nums">
                  {fmtSar(order.totalSarSnapshot, order.sarRoundingModeSnapshot)}
                </span>
              </div>
            </div>
          </div>

          {/* Store Contact & Policy Footer */}
          <footer className="pt-6 border-t border-olive/12 space-y-3 text-[11px] text-ink-soft">
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
              {settings.contactPhone && (
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Phone className="h-3.5 w-3.5 text-olive" />
                  {settings.contactPhone}
                </span>
              )}
              {settings.contactWhatsappDisplay && (
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <MessageCircle className="h-3.5 w-3.5 text-olive" />
                  {settings.contactWhatsappDisplay}
                </span>
              )}
              {settings.contactEmail && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-olive" />
                  {settings.contactEmail}
                </span>
              )}
              {settings.addressAr && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-olive" />
                  {settings.addressAr}
                </span>
              )}
            </div>
            <p className="text-center text-ink-soft/80">
              {settings.copyrightText || `© ${new Date().getFullYear()} ${settings.storeNameAr}`} — شكراً لاختياركم {settings.storeNameAr}
            </p>
          </footer>
        </div>
      </article>
    </div>
  );
}
