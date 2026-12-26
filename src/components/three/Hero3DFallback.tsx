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
            <stop offset="48%" stopColor="#E4D7C1" />
            <stop offset="100%" stopColor="#B59E7B" />
          </linearGradient>
          <linearGradient id="fb-sand-leather" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stopColor="#DEC8AD" />
            <stop offset="55%" stopColor="#CCB191" />
            <stop offset="100%" stopColor="#B39574" />
          </linearGradient>
        </defs>

        {/* Grounded soft contact shadow */}
        <ellipse cx="160" cy="272" rx="96" ry="12" fill="#241D13" opacity="0.2" />

        {/* Delicate olive/sage botanical grass tufts behind left & right pedestal edges */}
        <g fill="none" strokeLinecap="round">
          <path d="M88 264 C78 238 66 218 52 204" stroke="#5C6F3D" strokeWidth="3.2" />
          <path d="M96 262 C88 232 82 212 76 196" stroke="#4A5E31" strokeWidth="2.8" />
          <path d="M106 260 C100 236 96 220 92 208" stroke="#788557" strokeWidth="2.2" />
          <path d="M84 266 C70 248 56 238 42 232" stroke="#BBA67A" strokeWidth="2" />

          <path d="M232 264 C242 236 254 218 268 202" stroke="#5C6F3D" strokeWidth="3.2" />
          <path d="M224 262 C232 234 240 214 248 198" stroke="#4A5E31" strokeWidth="2.8" />
          <path d="M214 260 C220 238 226 224 232 212" stroke="#8E9764" strokeWidth="2.2" />
          <path d="M236 266 C250 248 264 240 278 234" stroke="#A5966B" strokeWidth="2" />
        </g>

        {/* Subtle low fluted travertine boutique pedestal + gold rim */}
        <rect x="78" y="254" width="164" height="18" rx="6" fill="url(#fb-travertine)" />
        <ellipse cx="160" cy="254" rx="82" ry="9" fill="#EAE0CE" stroke="#D8B35B" strokeWidth="1.8" />
        <ellipse cx="160" cy="272" rx="80" ry="7" fill="url(#fb-travertine)" opacity="0.7" />

        {/* Two subtle natural river pebbles beside the plinth base */}
        <ellipse cx="76" cy="272" rx="14" ry="7" fill="#D6C7B0" stroke="#B7A68C" strokeWidth="0.6" />
        <ellipse cx="94" cy="275" rx="9" ry="4.5" fill="#C3B39B" stroke="#A5947B" strokeWidth="0.6" />
        <ellipse cx="242" cy="272" rx="12" ry="6" fill="#878A75" stroke="#6E715D" strokeWidth="0.6" />

        {variant === 'perfume' && (
          <g transform="translate(0 -12)">
            {/* Frosted glass apothecary bottle */}
            <rect x="108" y="132" width="104" height="122" rx="28" fill="url(#fb-glass)" stroke="#F8F3EA" strokeWidth="1.5" />
            {/* Soft liquid level inside */}
            <rect x="118" y="156" width="84" height="86" rx="18" fill="#DEC89E" opacity="0.45" />
            {/* Ribbed brushed gold collar */}
            <rect x="136" y="110" width="48" height="22" rx="4" fill="url(#fb-brass)" />
            <line x1="138" y1="117" x2="182" y2="117" stroke="#8E6C22" strokeWidth="1" opacity="0.5" />
            <line x1="138" y1="124" x2="182" y2="124" stroke="#8E6C22" strokeWidth="1" opacity="0.5" />
            {/* Olive-jade spherical cap */}
            <circle cx="160" cy="76" r="35" fill="url(#fb-jade)" />
          </g>
        )}

        {variant === 'watch' && (
          <g transform="translate(0 -12) rotate(-14 160 150)">
            {/* Cognac leather strap */}
            <rect x="132" y="34" width="56" height="218" rx="14" fill="url(#fb-leather)" />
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
          <g transform="translate(0 -12)">
            {/* Matte sand headband arch */}
            <path d="M88 152 A72 78 0 0 1 232 152" fill="none" stroke="#DDD3C3" strokeWidth="22" strokeLinecap="round" />
            {/* Brushed gold accent bands */}
            <rect x="90" y="96" width="16" height="8" rx="2" fill="url(#fb-brass)" transform="rotate(-38 98 100)" />
            <rect x="214" y="96" width="16" height="8" rx="2" fill="url(#fb-brass)" transform="rotate(38 222 100)" />
            {/* Gold pivot stems */}
            <rect x="84" y="150" width="8" height="32" rx="3" fill="url(#fb-brass)" />
            <rect x="228" y="150" width="8" height="32" rx="3" fill="url(#fb-brass)" />
            {/* Earcup shells + plush cushions */}
            <ellipse cx="104" cy="202" rx="32" ry="42" fill="#CFC3B1" stroke="#DDD3C3" strokeWidth="8" />
            <ellipse cx="216" cy="202" rx="32" ry="42" fill="#CFC3B1" stroke="#DDD3C3" strokeWidth="8" />
          </g>
        )}

        {variant === 'bag' && (
          <g transform="translate(160 164) scale(1.16) translate(-160 -164)">
            {/* Draped crossbody leather strap curving behind left and forward on right */}
            <path
              d="M84 134 C58 176 58 214 96 220"
              fill="none"
              stroke="#BFA17E"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M236 134 C264 166 266 218 224 226 C198 230 176 226 164 218"
              fill="none"
              stroke="#CCB191"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M236 134 C264 166 266 218 224 226 C198 230 176 226 164 218"
              fill="none"
              stroke="#3E4A2A"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Side gold D-ring hardware */}
            <rect x="76" y="124" width="12" height="16" rx="4" fill="url(#fb-brass)" />
            <rect x="232" y="124" width="12" height="16" rx="4" fill="url(#fb-brass)" />
            {/* Structured warm-sand leather body */}
            <rect x="86" y="102" width="148" height="114" rx="22" fill="url(#fb-sand-leather)" stroke="#3E4A2A" strokeWidth="2.5" />
            {/* Curved front fold-over flap */}
            <rect x="84" y="100" width="152" height="68" rx="18" fill="url(#fb-sand-leather)" stroke="#3E4A2A" strokeWidth="2.2" />
            {/* Subtle cream saddle-stitch line */}
            <rect x="92" y="106" width="136" height="56" rx="14" fill="none" stroke="#EFE1CA" strokeWidth="1.1" strokeDasharray="3 4" opacity="0.75" />
            {/* Two-piece brushed champagne-gold bar clasp */}
            <rect x="136" y="159" width="48" height="8" rx="2" fill="url(#fb-brass)" />
            <rect x="136" y="169" width="48" height="7" rx="2" fill="url(#fb-brass)" />
            {/* Draped front strap gold buckle & punched adjustment holes */}
            <rect x="206" y="218" width="16" height="16" rx="3" fill="none" stroke="url(#fb-brass)" strokeWidth="3" />
            <circle cx="192" cy="225" r="1.6" fill="#4A3624" />
            <circle cx="184" cy="223" r="1.6" fill="#4A3624" />
          </g>
        )}
      </svg>
    </div>
  );
}
