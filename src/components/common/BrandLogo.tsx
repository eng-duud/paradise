import { useSiteConfig } from '../../context/SiteConfigContext';
import { apiUrl } from '../../lib/api';

interface BrandLogoProps {
  inverted?: boolean;
  compact?: boolean;
}

export function BrandLogo({ inverted = false, compact = false }: BrandLogoProps) {
  const { settings } = useSiteConfig();

  if (settings.logoUrl) {
    return (
      <div className="flex items-center gap-3 select-none">
        <img
          src={apiUrl(settings.logoUrl)}
          alt={settings.storeNameAr}
          className={`h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-cover bg-sand-white border ${
            inverted ? 'border-white/20' : 'border-olive/12'
          }`}
        />
        {!compact && (
          <div className="leading-none">
            <div className={`font-display font-bold text-lg sm:text-xl tracking-tight ${inverted ? 'text-sand-white' : 'text-olive-deep'}`}>
              {settings.storeNameAr}
            </div>
            <div
              className={`font-latin mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] ${
                inverted ? 'text-sun' : 'text-olive'
              }`}
            >
              {settings.storeNameEn}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border ${
          inverted
            ? 'bg-sun text-olive-deep border-white/20'
            : 'bg-olive text-sand-white border-olive-deep/10'
        }`}
      >
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M8 26.5V16.5a10 10 0 0 1 20 0v10"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12.5 26.5V17a5.5 5.5 0 0 1 11 0v9.5"
            stroke={inverted ? '#262818' : '#FFD21F'}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity={inverted ? '0.65' : '0.9'}
          />
          <path d="M5.5 26.5h25" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path
            d="M18 11.2l1.2 3.6 3.6 1.2-3.6 1.2L18 20.8l-1.2-3.6-3.6-1.2 3.6-1.2L18 11.2z"
            fill={inverted ? '#262818' : '#FFD21F'}
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-none">
          <div className={`font-display font-bold text-lg sm:text-xl tracking-tight ${inverted ? 'text-sand-white' : 'text-olive-deep'}`}>
            {settings.storeNameAr}
          </div>
          <div
            className={`font-latin mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] ${
              inverted ? 'text-sun' : 'text-olive'
            }`}
          >
            {settings.storeNameEn}
          </div>
        </div>
      )}
    </div>
  );
}
