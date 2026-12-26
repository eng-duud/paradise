import type { Hero3DVariant } from './Hero3DScene';
import { useSiteConfig } from '../../context/SiteConfigContext';

export function Hero3DFallback({ variant = 'perfume' }: { variant?: Hero3DVariant }) {
  const { settings } = useSiteConfig();

  return (
    <div className="relative h-full w-full flex items-center justify-center">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 65% at 50% 48%, rgba(251,248,242,0.72) 0%, rgba(243,237,226,0) 74%)',
        }}
      />

      <svg
        viewBox="0 0 320 300"
        className="relative z-10 h-full w-full max-w-[280px] drop-shadow-[0_14px_20px_rgba(38,40,24,0.12)]"
        role="img"
        aria-label={settings.storeNameAr}
      >
        <defs>
          <linearGradient id="fb-glass" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#EBE2D2" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#D3C2A6" stopOpacity="0.92" />
          </linearGradient>
          <radialGradient id="fb-jade" cx="35%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#728848" />
            <stop offset="52%" stopColor="#465726" />
            <stop offset="100%" stopColor="#263113" />
          </radialGradient>
          <linearGradient id="fb-brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0D483" />
            <stop offset="50%" stopColor="#C9A24B" />
            <stop offset="100%" stopColor="#8E6C22" />
          </linearGradient>
          <radialGradient id="fb-dial" cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#4B6235" />
            <stop offset="55%" stopColor="#2D3E21" />
            <stop offset="100%" stopColor="#1A2513" />
          </radialGradient>
          <linearGradient id="fb-leather" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B47644" />
            <stop offset="55%" stopColor="#945B30" />
            <stop offset="100%" stopColor="#6E3F1E" />
          </linearGradient>
          <linearGradient id="fb-travertine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#C4B090" />
            <stop offset="45%" stopColor="#E1D2BA" />
            <stop offset="100%" stopColor="#B59E7B" />
          </linearGradient>
        </defs>

        {/* Grounded soft contact shadow */}
        <ellipse cx="160" cy="264" rx="76" ry="12" fill="#2B2418" opacity="0.16" />

        {variant === 'perfume' && (
          <>
            {/* Frosted glass apothecary bottle */}
            <rect x="108" y="132" width="104" height="128" rx="28" fill="url(#fb-glass)" stroke="#F8F3EA" strokeWidth="1.5" />
            {/* Soft liquid level inside */}
            <rect x="118" y="158" width="84" height="90" rx="18" fill="#DEC89E" opacity="0.45" />
            {/* Ribbed brushed gold collar */}
            <rect x="136" y="110" width="48" height="22" rx="4" fill="url(#fb-brass)" />
            <line x1="138" y1="117" x2="182" y2="117" stroke="#8E6C22" strokeWidth="1" opacity="0.5" />
            <line x1="138" y1="124" x2="182" y2="124" stroke="#8E6C22" strokeWidth="1" opacity="0.5" />
            {/* Olive-jade spherical cap */}
            <circle cx="160" cy="76" r="36" fill="url(#fb-jade)" />
          </>
        )}

        {variant === 'watch' && (
          <g transform="rotate(-14 160 150)">
            {/* Cognac leather strap */}
            <rect x="132" y="34" width="56" height="226" rx="14" fill="url(#fb-leather)" />
            {/* Gold case & crown */}
            <rect x="218" y="142" width="10" height="16" rx="3" fill="url(#fb-brass)" />
            <circle cx="160" cy="150" r="64" fill="url(#fb-brass)" />
            {/* Olive sunburst dial */}
            <circle cx="160" cy="150" r="55" fill="url(#fb-dial)" />
            {/* Applied indices & live-style hands */}
            <line x1="160" y1="103" x2="160" y2="114" stroke="#E8C975" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="160" y1="186" x2="160" y2="197" stroke="#E8C975" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="113" y1="150" x2="124" y2="150" stroke="#E8C975" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="196" y1="150" x2="207" y2="150" stroke="#E8C975" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="160" y1="150" x2="160" y2="118" stroke="#E8C975" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="160" y1="150" x2="188" y2="164" stroke="#F0D483" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="160" cy="150" r="4" fill="#F0D483" />
          </g>
        )}

        {variant === 'audio' && (
          <>
            {/* Matte sand headband arch */}
            <path d="M88 152 A72 78 0 0 1 232 152" fill="none" stroke="#DDD3C3" strokeWidth="22" strokeLinecap="round" />
            {/* Brushed gold accent bands */}
            <rect x="90" y="96" width="16" height="8" rx="2" fill="url(#fb-brass)" transform="rotate(-38 98 100)" />
            <rect x="214" y="96" width="16" height="8" rx="2" fill="url(#fb-brass)" transform="rotate(38 222 100)" />
            {/* Gold pivot stems */}
            <rect x="84" y="150" width="8" height="32" rx="3" fill="url(#fb-brass)" />
            <rect x="228" y="150" width="8" height="32" rx="3" fill="url(#fb-brass)" />
            {/* Earcup shells + plush cushions */}
            <ellipse cx="104" cy="204" rx="32" ry="44" fill="#CFC3B1" stroke="#DDD3C3" strokeWidth="8" />
            <ellipse cx="216" cy="204" rx="32" ry="44" fill="#CFC3B1" stroke="#DDD3C3" strokeWidth="8" />
          </>
        )}

        {variant === 'living' && (
          <>
            {/* Fluted travertine vessel */}
            <rect x="96" y="102" width="128" height="158" rx="10" fill="url(#fb-travertine)" />
            {Array.from({ length: 11 }).map((_, idx) => (
              <rect
                key={idx}
                x={106 + idx * 10.5}
                y="108"
                width="4"
                height="146"
                rx="2"
                fill="#A89171"
                opacity="0.45"
              />
            ))}
            {/* Flush closed brushed brass lid */}
            <rect x="95" y="82" width="130" height="22" rx="4" fill="url(#fb-brass)" />
          </>
        )}
      </svg>
    </div>
  );
}
