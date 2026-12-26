import { useRef, useState } from 'react';
import type { ShippingZoneDTO } from '@paradise/shared';

type TabKey = 'details' | 'shipping' | 'returns';

interface ProductInfoTabsProps {
  descriptionAr: string;
  shortDescriptionAr: string;
  sku: string | null;
  shippingPolicyAr: string;
  returnPolicyAr: string;
  shippingZones: ShippingZoneDTO[];
  fmtYer: (amountYer: number) => string;
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'details', label: 'التفاصيل' },
  { key: 'shipping', label: 'الشحن' },
  { key: 'returns', label: 'الاسترجاع' },
];

export function ProductInfoTabs({
  descriptionAr,
  shortDescriptionAr,
  sku,
  shippingPolicyAr,
  returnPolicyAr,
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
    <section aria-label="معلومات المنتج والسياسات" className="pt-2">
      {/* Clean Underline WAI-ARIA Tab Bar */}
      <div
        role="tablist"
        aria-label="تبويبات معلومات المنتج"
        className="flex items-center gap-6 overflow-x-auto border-b border-olive/12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map(({ key, label }, idx) => {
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
              className={`shrink-0 pb-3 text-sm border-b-2 -mb-px transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-olive ${
                selected
                  ? 'border-olive text-olive-deep font-bold'
                  : 'border-transparent text-ink-soft font-medium hover:text-olive-deep'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Clean Tab Panels */}
      <div className="pt-5">
        {activeTab === 'details' && (
          <div
            id="product-panel-details"
            role="tabpanel"
            aria-labelledby="product-tab-details"
            className="space-y-3 max-w-3xl"
          >
            {descriptionAr || shortDescriptionAr ? (
              <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">
                {descriptionAr || shortDescriptionAr}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">لا توجد تفاصيل إضافية لهذا المنتج حالياً.</p>
            )}
            {sku && (
              <p className="text-xs text-ink-soft/65 tabular-nums">
                رمز المنتج: <span className="font-latin">{sku}</span>
              </p>
            )}
          </div>
        )}

        {activeTab === 'shipping' && (
          <div
            id="product-panel-shipping"
            role="tabpanel"
            aria-labelledby="product-tab-shipping"
            className="space-y-4 max-w-3xl"
          >
            {shippingPolicyAr ? (
              <p className="text-sm leading-loose text-ink-soft whitespace-pre-line">
                {shippingPolicyAr}
              </p>
            ) : (
              <p className="text-sm text-ink-soft">توصيل متاح إلى جميع المحافظات المدرجة أدناه.</p>
            )}
            {shippingZones.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {shippingZones.map((zone) => (
                  <div
                    key={zone.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white border border-olive/10 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-olive-deep truncate">{zone.nameAr}</div>
                      {zone.estimatedDaysAr && (
                        <div className="text-ink-soft/75 mt-0.5">{zone.estimatedDaysAr}</div>
                      )}
                    </div>
                    <span className="shrink-0 font-semibold text-olive tabular-nums">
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
            className="max-w-3xl"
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
          </div>
        )}
      </div>
    </section>
  );
}
