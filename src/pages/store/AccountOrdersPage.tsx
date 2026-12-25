import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LogOut, PackageSearch, AlertTriangle, CheckCircle2, ShoppingBag, ArrowLeft, FileText, Send } from 'lucide-react';
import { ACCOUNT_STATUS_LABELS, VERIFICATION_METHOD_LABELS } from '@paradise/shared';
import { apiFetch, type OrderDTO } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge';
import { usePageSeo } from '../../lib/seo';

export function AccountOrdersPage() {
  const { user, logout, isLoading: authLoading, isPendingApproval, telegramEnabled, telegramBotUsername } = useAuth();
  const { settings, fmtYer, fmtSar } = useSiteConfig();
  usePageSeo({
    title: `طلباتي | ${settings.storeNameAr}`,
    description: `إدارة ومتابعة طلباتك في ${settings.storeNameAr}`,
    canonicalPath: '/account/orders',
    noIndex: true,
  });
  const navigate = useNavigate();

  const { data, isLoading } = useQuery<{ orders: OrderDTO[] }>({
    queryKey: ['account-orders', user?.id],
    queryFn: () => apiFetch('/api/account/orders'),
    enabled: Boolean(user?.id),
  });

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-4">
        <div className="h-32 rounded-[1.75rem] skeleton-shimmer" />
        <div className="h-28 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <div className="surface-plinth rounded-[2rem] p-10 space-y-4">
          <h1 className="text-2xl font-extrabold text-olive-deep">يرجى تسجيل الدخول أولاً</h1>
          <p className="text-sm text-ink-soft">سجّل دخولك لاستعراض سجل طلباتك وحالتها.</p>
          <Link to="/auth?redirect=/account/orders" className="inline-flex rounded-xl px-6 py-3 text-sm btn-sun">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    );
  }

  const orders = data?.orders ?? [];
  const initialLetter = user.name.trim().charAt(0) || 'م';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10 sm:px-6 space-y-7">
      {/* Profile Header Card */}
      <div className="surface-plinth rounded-[1.75rem] p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-olive text-xl font-extrabold text-sun shadow-xs">
            {initialLetter}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-extrabold text-olive-deep truncate">مرحباً، {user.name}</h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                  user.status === 'ACTIVE'
                    ? 'bg-olive text-sand-white'
                    : 'bg-amber-100 border border-amber-300 text-amber-950'
                }`}
              >
                {user.status === 'ACTIVE' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-sun" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {ACCOUNT_STATUS_LABELS[user.status]}
                {user.status === 'ACTIVE' && user.verificationMethod !== 'NONE'
                  ? ` (${VERIFICATION_METHOD_LABELS[user.verificationMethod]})`
                  : ''}
              </span>
            </div>
            <p dir="ltr" className="text-sm text-ink-soft tabular-nums text-right">
              {user.phone}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/');
          }}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm btn-outline-olive cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          تسجيل الخروج
        </button>
      </div>

      {isPendingApproval && (
        <div className="rounded-2xl bg-amber-50 border-2 border-amber-400/70 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-amber-950">حسابك بانتظار التفعيل</h2>
            <p className="text-xs text-amber-900 leading-relaxed">
              وثّق حسابك عبر بوت تيليجرام التلقائي أو كود واتساب المتجر لتتمكن من إتمام الطلبات.
            </p>
          </div>
          <Link to="/activate-account" className="rounded-xl px-5 py-2.5 text-sm btn-sun">
            تفعيل الحساب الآن
          </Link>
        </div>
      )}

      {!isPendingApproval && !user.telegramLinked && telegramEnabled && telegramBotUsername && (
        <div className="rounded-2xl bg-sand-white/90 border border-olive/15 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-olive text-sun">
              <Send className="h-4 w-4" />
            </span>
            <p className="text-xs text-ink-soft leading-relaxed">
              اربط حسابك بـ <strong className="text-olive-deep">تيليجرام</strong> لاستلام إشعارات طلباتك ورابط الفاتورة وتفعيل التحقق بخطوتين.
            </p>
          </div>
          <a
            href={`https://t.me/${encodeURIComponent(telegramBotUsername.trim())}?start=verify`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs btn-olive shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            ربط تيليجرام
          </a>
        </div>
      )}

      {/* Orders Section */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="section-title text-xl sm:text-2xl">طلباتي السابقة</h2>
          {!isLoading && orders.length > 0 && (
            <span className="rounded-full bg-olive/10 px-3 py-0.5 text-xs font-bold text-olive-deep tabular-nums">
              {orders.length} طلب
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <div className="h-28 rounded-2xl skeleton-shimmer" />
            <div className="h-28 rounded-2xl skeleton-shimmer" />
          </div>
        ) : orders.length === 0 ? (
          <div className="surface-glass rounded-[1.75rem] p-12 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-olive/10 text-olive">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-extrabold text-olive-deep">لا توجد طلبات مسجلة في حسابك بعد</p>
              <p className="text-sm text-ink-soft">تصفح منتجاتنا وابدأ أول طلب لك بكل سهولة.</p>
            </div>
            <Link to="/products" className="inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm btn-sun">
              ابدأ التسوق
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {orders.map((order) => (
              <div
                key={order.id}
                className="surface-glass rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-sand-white/90 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-latin font-extrabold text-base text-olive-deep">{order.orderNumber}</span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="text-xs text-ink-soft tabular-nums">
                    {new Date(order.createdAt).toLocaleString('ar-YE')} • {order.items.length} عناصر
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-olive/10">
                  <div className="text-right sm:text-left tabular-nums">
                    <div className="font-extrabold text-olive-deep">{fmtYer(order.totalYer)}</div>
                    <div className="text-xs font-semibold text-olive">
                      {fmtSar(order.totalSarSnapshot, order.sarRoundingModeSnapshot)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs btn-outline-olive"
                    >
                      <FileText className="h-4 w-4 text-olive" />
                      الفاتورة
                    </Link>
                    <Link
                      to={`/track-order?order=${encodeURIComponent(order.orderNumber)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs btn-olive"
                    >
                      <PackageSearch className="h-4 w-4" />
                      التفاصيل
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
