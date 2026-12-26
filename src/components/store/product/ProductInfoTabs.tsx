import { useRef, useState } from 'react';
import { FileText, RefreshCw, ShieldCheck, Truck } from 'lucide-react';
import type { ShippingZoneDTO } from '@paradise/shared';

type TabKey = 'details' | 'shipping' | 'returns';

interface ProductInfoTabsProps {
  descriptionAr: string;
  shortDescriptionAr: string;
  sku: string | null;
  shippingPolicyAr: string;
  returnPolicyAr: string;
  freeShippingThresholdYer: number | null;
  shippingZones: ShippingZoneDTO[];
  fmtYer: (amountYer: number) => string;
}

const TABS: Array<{ key: TabKey; label: string; Icon: typeof FileText }> = [
  { key: 'details', label: 'تفاصيل المنتج', Icon: FileText },
  { key: 'shipping', label: 'الشحن والتوصيل', Icon: Truck },
  { key: 'returns', label: 'الاستبدال والاسترجاع', Icon: RefreshCw },
];

export function ProductInfoTabs({
  descriptionAr,
  shortDescriptionAr,
  sku,
  shippingPolicyAr,
  returnPolicyAr,
  freeShippingThresholdYer,
  shippingZones,
  fmtYer,
}: ProductInfoTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('details');
  const tabRefs = useRef<Record<TabKey, HTMLButtonElement | null>>({
    details: null,
    shipping: null,
    returns: null,
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowLeft') {
      // RTL: ArrowLeft moves to next tab
      nextIdx = (currentIdx + 1) % TABS.length;
    } else if (e.key === 'ArrowRight') {
      // RTL: ArrowRight moves to previous tab
      nextIdx = (currentIdx - 1 + TABS.length) % TABS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = TABS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const target = TABS[nextIdx];
      setActiveTab(target.key);
      tabRefs.current[target.key]?.focus();
    }
  };

  return (
    <section
      aria-label="معلومات المنتج والسياسات"
      className="surface-plinth rounded-[1.4rem] sm:rounded-[1.75rem] overflow-hidden"
    >
      {/* WAI-ARIA Tab Bar */}
      <div
        role="tablist"
        aria-label="تبويبات معلومات المنتج"
        className="flex items-center gap-1 overflow-x-auto border-b border-olive/12 bg-sand-light/55 px-2 pt-2 sm:px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map(({ key, label, Icon }, idx) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[key] = el;
              }}
              id={`product-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`product-panel-${key}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-t-xl px-3.5 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-olive ${
                selected
                  ? 'border-olive bg-sand-white text-olive-deep shadow-xs'
                  : 'border-transparent text-ink-soft hover:text-olive-deep hover:bg-sand-white/50'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="bg-sand-white/80 p-4 sm:p-6">
        {activeTab === 'details' && (
          <div
            id="product-panel-details"
            role="tabpanel"
            aria-labelledby="product-tab-details"
            className="space-y-3"
          >
            {descriptionAr || shortDescriptionAr ? (
              <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">
                {descriptionAr || shortDescriptionAr}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">لا توجد تفاصيل إضافية لهذا المنتج حالياً.</p>
            )}
            {sku && (
              <div className="inline-flex items-center gap-2 rounded-lg bg-sand-light px-3 py-1.5 text-xs font-semibold text-olive-deep">
                <span>رمز المنتج:</span>
                <span className="font-latin tabular-nums">{sku}</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'shipping' && (
          <div
            id="product-panel-shipping"
            role="tabpanel"
            aria-labelledby="product-tab-shipping"
            className="space-y-4"
          >
            {freeShippingThresholdYer && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-olive/10 border border-olive/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-olive-deep tabular-nums">
                <Truck className="h-4 w-4 text-olive shrink-0" aria-hidden="true" />
                <span>شحن مجاني للطلبات فوق {fmtYer(freeShippingThresholdYer)}</span>
              </div>
            )}
            {shippingPolicyAr ? (
              <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">
                {shippingPolicyAr}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">توصيل موثوق وسريع إلى جميع المحافظات المتاحة.</p>
            )}
            {shippingZones.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {shippingZones.map((zone) => (
                  <div
                    key={zone.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-sand-light/75 border border-olive/10 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-olive-deep truncate">{zone.nameAr}</div>
                      {zone.estimatedDaysAr && (
                        <div className="text-ink-soft mt-0.5">{zone.estimatedDaysAr}</div>
                      )}
                    </div>
                    <span className="shrink-0 font-bold text-olive tabular-nums">
                      {zone.feeYer <= 0 ? 'مجاني' : fmtYer(zone.feeYer)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'returns' && (
          <div
            id="product-panel-returns"
            role="tabpanel"
            aria-labelledby="product-tab-returns"
            className="space-y-3"
          >
            {returnPolicyAr ? (
              <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">
                {returnPolicyAr}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">
                يرجى التواصل مع فريق خدمة العملاء للاستفسار عن شروط الاستبدال والاسترجاع.
              </p>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl bg-sand-light px-3.5 py-2 text-xs font-semibold text-olive-deep">
              <ShieldCheck className="h-4 w-4 text-olive shrink-0" aria-hidden="true" />
              <span>تثبيت سعر الصرف لحظة إتمام الطلب</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
