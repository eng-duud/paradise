import type { Hero3DVariant } from './Hero3DScene';
import { useSiteConfig } from '../../context/SiteConfigContext';

export function Hero3DFallback({ variant = 'perfume' }: { variant?: Hero3DVariant }) {
  const { settings } = useSiteConfig();
  return (
    <div className="relative h-full w-full min-h-[200px] sm:min-h-[320px] lg:min-h-[460px] overflow-hidden rounded-xl lg:rounded-[2rem] flex items-center justify-center p-2 sm:p-6">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(251,248,242,0.95) 0%, rgba(239,229,211,0.62) 52%, rgba(216,195,160,0.18) 88%)',
        }}
      />
      <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 h-36 w-3/4 rounded-full bg-sun/25 blur-3xl pointer-events-none" />

      <svg
        viewBox="0 0 420 440"
        className="relative z-10 h-full w-full max-w-[390px] drop-shadow-[0_24px_38px_rgba(38,40,24,0.2)]"
        role="img"
        aria-label={settings.storeNameAr}
      >
        <defs>
          <linearGradient id="p-arch" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6D714A" />
            <stop offset="55%" stopColor="#5B5E3C" />
            <stop offset="100%" stopColor="#3B3E25" />
          </linearGradient>
          <linearGradient id="p-vessel" x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#F4EBDC" />
            <stop offset="100%" stopColor="#D6C09D" />
          </linearGradient>
          <linearGradient id="p-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0A6" />
            <stop offset="45%" stopColor="#FFD21F" />
            <stop offset="100%" stopColor="#C99E08" />
          </linearGradient>
          <linearGradient id="p-plinth" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBF8F2" />
            <stop offset="40%" stopColor="#E6D5BA" />
            <stop offset="100%" stopColor="#C4AC85" />
          </linearGradient>
          <radialGradient id="p-sphere" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#858A5E" />
            <stop offset="55%" stopColor="#5B5E3C" />
            <stop offset="100%" stopColor="#262818" />
          </radialGradient>
        </defs>

        {/* Shared Fluted Pedestal */}
        <ellipse cx="210" cy="364" rx="156" ry="28" fill="#C4AC85" opacity="0.55" />
        <path d="M74 322 H346 V356 A136 22 0 0 1 74 356 Z" fill="url(#p-plinth)" />
        {Array.from({ length: 13 }).map((_, idx) => (
          <rect key={idx} x={96 + idx * 19} y="328" width="4" height="32" rx="2" fill="#FBF8F2" opacity="0.45" />
        ))}
        <ellipse cx="210" cy="322" rx="138" ry="20" fill="#FBF8F2" />
        <ellipse cx="210" cy="324" rx="138" ry="20" fill="none" stroke="url(#p-gold)" strokeWidth="2.8" />

        {variant === 'perfume' && (
          <>
            <ellipse cx="210" cy="218" rx="154" ry="56" fill="none" stroke="url(#p-gold)" strokeWidth="6" transform="rotate(-18 210 218)" opacity="0.9" />
            <path d="M96 322 V190 A114 114 0 0 1 324 190 V322 H286 V190 A76 76 0 0 0 134 190 V322 Z" fill="url(#p-arch)" />
            <circle cx="132" cy="288" r="28" fill="url(#p-sphere)" />
            <rect x="276" y="210" width="46" height="106" rx="10" fill="#E5D4B8" stroke="#FBF8F2" strokeWidth="1.5" />
            <rect x="294" y="224" width="3.5" height="78" rx="1.5" fill="url(#p-gold)" />
            <path d="M180 318 C166 286 164 252 178 228 C186 214 194 206 195 190 H225 C226 206 234 214 242 228 C256 252 254 286 240 318 Z" fill="url(#p-vessel)" />
            <rect x="191" y="182" width="38" height="10" rx="4" fill="url(#p-gold)" />
            <circle cx="210" cy="158" r="22" fill="url(#p-sphere)" />
            <circle cx="210" cy="130" r="6" fill="url(#p-gold)" />
          </>
        )}

        {variant === 'watch' && (
          <>
            <ellipse cx="210" cy="204" rx="146" ry="52" fill="none" stroke="url(#p-gold)" strokeWidth="4" transform="rotate(14 210 204)" opacity="0.85" />
            <rect x="180" y="72" width="60" height="248" rx="16" fill="#B98A54" />
            <circle cx="210" cy="198" r="78" fill="url(#p-gold)" />
            <circle cx="210" cy="198" r="66" fill="url(#p-sphere)" />
            <line x1="210" y1="198" x2="210" y2="148" stroke="#FBF8F2" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="210" y1="198" x2="244" y2="214" stroke="#FFD21F" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="210" cy="198" r="6" fill="url(#p-gold)" />
          </>
        )}

        {variant === 'audio' && (
          <>
            <path d="M110 232 A86 92 0 0 1 282 232" fill="none" stroke="#DDD0BA" strokeWidth="22" strokeLinecap="round" />
            <rect x="94" y="216" width="38" height="78" rx="18" fill="#DDD0BA" stroke="url(#p-gold)" strokeWidth="3" />
            <rect x="260" y="216" width="38" height="78" rx="18" fill="#DDD0BA" stroke="url(#p-gold)" strokeWidth="3" />
            <rect x="256" y="232" width="84" height="88" rx="16" fill="url(#p-arch)" />
            <ellipse cx="298" cy="236" rx="40" ry="12" fill="url(#p-gold)" />
            <ellipse cx="298" cy="194" rx="34" ry="8" fill="none" stroke="#FFD21F" strokeWidth="2.5" opacity="0.65" />
          </>
        )}

        {variant === 'living' && (
          <>
            <ellipse cx="252" cy="222" rx="74" ry="20" fill="#FFD21F" opacity="0.28" />
            <rect x="245" y="182" width="14" height="132" rx="6" fill="url(#p-arch)" />
            <ellipse cx="252" cy="316" rx="54" ry="12" fill="url(#p-arch)" />
            <path d="M174 188 A78 68 0 0 1 330 188 Z" fill="url(#p-arch)" />
            <ellipse cx="252" cy="188" rx="74" ry="12" fill="#FFF3C4" />
            <rect x="108" y="228" width="86" height="90" rx="12" fill="#E5D4B8" stroke="#FBF8F2" strokeWidth="2" />
            <rect x="105" y="218" width="92" height="18" rx="6" fill="url(#p-gold)" />
          </>
        )}
      </svg>
    </div>
  );
}
