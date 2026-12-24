import { ORDER_STATUS_LABELS, type OrderStatus } from '@paradise/shared';

const STATUS_STYLES: Record<OrderStatus, { pill: string; dot: string }> = {
  PENDING_PAYMENT_REVIEW: {
    pill: 'bg-sun/35 text-ink-deep border border-sun-hover/45',
    dot: 'bg-amber-600',
  },
  RECEIPT_REJECTED_RETRY: {
    pill: 'bg-amber-100 text-amber-950 border border-amber-400/60',
    dot: 'bg-amber-600',
  },
  CONFIRMED: {
    pill: 'bg-olive text-sand-white border border-olive-dark/40',
    dot: 'bg-sun',
  },
  PREPARING: {
    pill: 'bg-olive/15 text-olive-deep border border-olive/30',
    dot: 'bg-olive',
  },
  SHIPPED: {
    pill: 'bg-sky-50 text-sky-900 border border-sky-300/80',
    dot: 'bg-sky-600',
  },
  DELIVERED: {
    pill: 'bg-emerald-50 text-emerald-900 border border-emerald-300/80',
    dot: 'bg-emerald-600',
  },
  CANCELLED: {
    pill: 'bg-rose-50 text-rose-900 border border-rose-300/80',
    dot: 'bg-rose-600',
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} aria-hidden="true" />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
