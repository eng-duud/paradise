export function Hero3DFallback() {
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
        aria-label="بارادايس"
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

        {/* Outer orbital gold ring (back half) */}
        <ellipse
          cx="210"
          cy="218"
          rx="154"
          ry="56"
          fill="none"
          stroke="url(#p-gold)"
          strokeWidth="6"
          transform="rotate(-18 210 218)"
          opacity="0.9"
        />

        {/* Olive Gallery Arch */}
        <path
          d="M96 322 V190 A114 114 0 0 1 324 190 V322 H286 V190 A76 76 0 0 0 134 190 V322 Z"
          fill="url(#p-arch)"
        />
        <path
          d="M134 190 A76 76 0 0 1 286 190"
          fill="none"
          stroke="url(#p-gold)"
          strokeWidth="2.4"
          opacity="0.85"
        />

        {/* Fluted Pedestal */}
        <ellipse cx="210" cy="364" rx="156" ry="28" fill="#C4AC85" opacity="0.55" />
        <path d="M74 322 H346 V356 A136 22 0 0 1 74 356 Z" fill="url(#p-plinth)" />
        {Array.from({ length: 13 }).map((_, idx) => {
          const x = 96 + idx * 19;
          return <rect key={idx} x={x} y="328" width="4" height="32" rx="2" fill="#FBF8F2" opacity="0.45" />;
        })}
        <ellipse cx="210" cy="322" rx="138" ry="20" fill="#FBF8F2" />
        <ellipse cx="210" cy="324" rx="138" ry="20" fill="none" stroke="url(#p-gold)" strokeWidth="2.8" />

        {/* Ceramic counterweight sphere */}
        <circle cx="132" cy="288" r="28" fill="url(#p-sphere)" />

        {/* Sand Monolith */}
        <rect x="276" y="210" width="46" height="106" rx="10" fill="#E5D4B8" stroke="#FBF8F2" strokeWidth="1.5" />
        <rect x="294" y="224" width="3.5" height="78" rx="1.5" fill="url(#p-gold)" />

        {/* Centerpiece Sculpted Ceramic Vessel */}
        <path
          d="M180 318 C166 286 164 252 178 228 C186 214 194 206 195 190 H225 C226 206 234 214 242 228 C256 252 254 286 240 318 Z"
          fill="url(#p-vessel)"
        />
        <rect x="191" y="182" width="38" height="10" rx="4" fill="url(#p-gold)" />
        <circle cx="210" cy="158" r="22" fill="url(#p-sphere)" />
        <circle cx="210" cy="130" r="6" fill="url(#p-gold)" />

        {/* Crystal Prism */}
        <polygon
          points="296,86 318,116 296,146 274,116"
          fill="#FFF8D6"
          fillOpacity="0.88"
          stroke="url(#p-gold)"
          strokeWidth="1.8"
        />
        <line x1="296" y1="86" x2="296" y2="146" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="1.4" />

        {/* Orbiting golden bead */}
        <circle cx="96" cy="240" r="8" fill="url(#p-gold)" />
        <circle cx="332" cy="176" r="5.5" fill="url(#p-gold)" />
      </svg>
    </div>
  );
}
