import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, Eye, Download, RotateCcw, ShoppingCart, X } from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from '@paradise/shared';
import { apiFetch, apiUrl, type AdminOrdersResponse } from '../../lib/api';
import { adminPath } from '../../lib/adminPath';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { OrderStatusBadge } from '../../components/common/OrderStatusBadge';

const EMPTY_COUNTS: Record<OrderStatus, number> = {
  PENDING_PAYMENT_REVIEW: 0,
  RECEIPT_REJECTED_RETRY: 0,
  CONFIRMED: 0,
  PREPARING: 0,
  SHIPPED: 0,
  DELIVERED: 0,
  CANCELLED: 0,
};

export function AdminOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') ?? 'ALL';
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const { fmtYer, fmtSar } = useSiteConfig();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const { data, isLoading } = useQuery<AdminOrdersResponse>({
    queryKey: ['admin-orders', status, debouncedSearch],
    queryFn: () =>
      apiFetch(
        `/api/admin/orders?status=${encodeURIComponent(status)}&search=${encodeURIComponent(debouncedSearch)}`
      ),
  });

  const statusCounts = data?.statusCounts ?? { total: 0, byStatus: EMPTY_COUNTS };

  const setStatusFilter = (nextStatus: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextStatus === 'ALL') next.delete('status');
    else next.set('status', nextStatus);
    setSearchParams(next);
  };

  const hasFilters = status !== 'ALL' || search.trim() !== '';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const exportUrl = `/api/admin/orders/export?status=${encodeURIComponent(status)}&search=${encodeURIComponent(debouncedSearch)}`;
      const res = await fetch(apiUrl(exportUrl), { credentials: 'include' });
      if (!res.ok) {
        let message = 'تعذر تصدير ملف CSV';
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) message = errJson.error;
        } catch {
          // ignore non-JSON error body
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
      const filename =
        filenameMatch?.[1] || `paradise-orders-${status.toLowerCase()}.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      toast.success('تم تصدير الطلبات إلى ملف CSV');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تصدير الطلبات');
    } finally {
      setExporting(false);
    }
  };

  const orders = data?.orders ?? [];

  return (
    <div className="space-y-6">
      {/* Consistent Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-olive-deep tracking-tight">
              الطلبات ومراجعة الإيصالات
            </h1>
            <span className="rounded-full bg-olive/12 px-2.5 py-0.5 text-xs font-bold text-olive-deep tabular-nums">
              {statusCounts.total}
            </span>
          </div>
          <p className="text-sm text-ink-soft mt-1">
            راجع إيصالات التحويل الخاصة، واعتمد الدفع، وأدِر حالات التجهيز والشحن.
          </p>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleExportCsv()}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm btn-outline-olive cursor-pointer disabled:opacity-50"
        >
          <Download className="h-4 w-4 text-olive" />
          {exporting ? 'جاري التصدير...' : 'تصدير CSV'}
        </button>
      </div>

      {/* Clickable Status Count Summary Chips */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية حسب حالة الطلب">
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          aria-pressed={status === 'ALL'}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer whitespace-nowrap transition-all ${
            status === 'ALL'
              ? 'bg-olive text-sand-white border-olive-dark shadow-xs'
              : 'bg-sand-white/90 text-olive-deep border-olive/18 hover:border-olive'
          }`}
        >
          <span>الكل</span>
          <span
            className={`rounded-full px-2 py-0.5 tabular-nums ${
              status === 'ALL'
                ? 'bg-sand-white/20 text-sand-white'
                : 'bg-olive/10 text-olive-deep'
            }`}
          >
            {statusCounts.total}
          </span>
        </button>

        {ORDER_STATUSES.map((s) => {
          const isActive = status === s;
          const count = statusCounts.byStatus[s];
          const isPendingHighlight = s === 'PENDING_PAYMENT_REVIEW' && count > 0;

          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(isActive ? 'ALL' : s)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer whitespace-nowrap transition-all ${
                isActive
                  ? isPendingHighlight
                    ? 'bg-sun text-ink-deep border-sun-hover shadow-xs'
                    : 'bg-olive text-sand-white border-olive-dark shadow-xs'
                  : isPendingHighlight
                    ? 'bg-sun/25 text-ink-deep border-sun-hover/55 hover:bg-sun/45'
                    : 'bg-sand-white/90 text-olive-deep border-olive/18 hover:border-olive'
              }`}
            >
              <span>{ORDER_STATUS_LABELS[s]}</span>
              <span
                className={`rounded-full px-2 py-0.5 tabular-nums ${
                  isActive
                    ? isPendingHighlight
                      ? 'bg-ink-deep/10 text-ink-deep'
                      : 'bg-sand-white/20 text-sand-white'
                    : isPendingHighlight
                      ? 'bg-sun text-ink-deep'
                      : 'bg-olive/10 text-olive-deep'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Structured Filter & Search Toolbar */}
      <div className="surface-glass rounded-2xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="relative md:col-span-8">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-olive/70 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الطلب أو اسم العميل أو رقم الهاتف..."
              className="input-paradise pr-10 pl-9 py-2.5 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="مسح البحث"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-ink-soft hover:bg-sand-light hover:text-olive-deep cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="تصفية الطلبات حسب الحالة"
              className="input-paradise py-2.5 text-sm font-semibold"
            >
              <option value="ALL">جميع الحالات</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="إعادة تعيين الفلاتر"
                aria-label="إعادة تعيين الفلاتر"
                className="shrink-0 rounded-xl p-2.5 bg-sand-white border border-olive/20 text-olive-deep hover:border-olive cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="surface-glass rounded-[1.75rem] overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-sand-card" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShoppingCart className="h-10 w-10 text-olive/35 mx-auto" />
            <p className="text-sm font-bold text-olive-deep">لا توجد طلبات مطابقة حالياً</p>
            <p className="text-xs text-ink-soft">
              {hasFilters ? 'جرّب تعديل معايير البحث أو إزالة الفلتر.' : 'ستظهر الطلبات الجديدة هنا فور إنشائها.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs btn-outline-olive cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                عرض كل الطلبات
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-sand-light/85 border-b border-olive/15 text-xs text-ink-soft">
                <tr>
                  <th className="py-3.5 pr-5 pl-3 font-bold whitespace-nowrap">رقم الطلب</th>
                  <th className="py-3.5 px-3 font-bold whitespace-nowrap">العميل</th>
                  <th className="py-3.5 px-3 font-bold whitespace-nowrap">المدينة وطريقة الدفع</th>
                  <th className="py-3.5 px-3 font-bold whitespace-nowrap">الإجمالي</th>
                  <th className="py-3.5 px-3 font-bold whitespace-nowrap">الحالة</th>
                  <th className="py-3.5 px-3 font-bold whitespace-nowrap">التاريخ</th>
                  <th className="py-3.5 pl-5 pr-3 font-bold text-left whitespace-nowrap">مراجعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-olive/10">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-sand-white/70 transition-colors">
                    <td className="py-3.5 pr-5 pl-3 whitespace-nowrap">
                      <Link
                        to={adminPath(`orders/${order.id}`)}
                        className="font-latin font-bold text-olive-deep hover:text-olive hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-olive-deep">{order.customerName}</div>
                      <div dir="ltr" className="text-xs text-ink-soft text-right tabular-nums">
                        {order.customerPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-semibold text-olive-deep">{order.cityNameSnapshot}</div>
                      <div className="text-xs text-ink-soft">
                        {order.paymentMethodNameSnapshot}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 tabular-nums whitespace-nowrap">
                      <div className="font-bold text-olive-deep">{fmtYer(order.totalYer)}</div>
                      <div className="text-xs text-olive font-semibold">
                        {fmtSar(order.totalSarSnapshot)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="py-3.5 px-3 text-xs text-ink-soft tabular-nums whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleDateString('ar-YE')}
                    </td>
                    <td className="py-3.5 pl-5 pr-3 text-left whitespace-nowrap">
                      <Link
                        to={adminPath(`orders/${order.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs btn-olive"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        فتح
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
