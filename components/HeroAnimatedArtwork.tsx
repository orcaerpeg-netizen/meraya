"use client";

export function HeroMensScissorArt() {
  return (
    <div
      className="pointer-events-none select-none w-52 xl:w-64 h-64 flex items-center justify-center anim-float"
      aria-hidden="true"
    >
      <svg viewBox="0 0 260 260" className="w-full h-full drop-shadow-xl">
        <defs>
          <radialGradient id="mensAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="steelBlade" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id="tealGrip" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#0f766e" />
          </linearGradient>
          <linearGradient id="goldPivot" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
        </defs>

        {/* Soft circular glow */}
        <circle cx="130" cy="130" r="115" fill="url(#mensAura)" />
        <circle
          cx="130"
          cy="130"
          r="94"
          fill="none"
          stroke="#14b8a6"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />

        {/* Subtle styling comb angled behind */}
        <g transform="translate(152, 52) rotate(32)" opacity="0.88">
          <rect x="0" y="0" width="16" height="122" rx="8" fill="#0f766e" />
          <rect x="14" y="8" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="18" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="28" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="38" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="48" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="58" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="68" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="78" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="88" width="22" height="4" rx="2" fill="#5eead4" />
          <rect x="14" y="98" width="22" height="4" rx="2" fill="#5eead4" />
        </g>

        {/* Animated Barber Scissors */}
        <g transform="translate(10, 12)">
          {/* Upper Blade & Handle */}
          <g className="anim-snip-top">
            <path
              d="M 118 118 L 194 68 C 204 62, 208 66, 198 76 L 124 128 Z"
              fill="url(#steelBlade)"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <path
              d="M 118 118 L 76 146"
              stroke="#0f766e"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx="62" cy="156" r="19" fill="none" stroke="url(#tealGrip)" strokeWidth="8" />
            <circle cx="62" cy="156" r="13" fill="#ffffff" fillOpacity="0.35" />
          </g>

          {/* Lower Blade & Handle */}
          <g className="anim-snip-bottom">
            <path
              d="M 118 126 L 194 176 C 204 182, 208 178, 198 168 L 124 116 Z"
              fill="url(#steelBlade)"
              stroke="#475569"
              strokeWidth="1.5"
            />
            <path
              d="M 118 126 L 76 98"
              stroke="#0f766e"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <circle cx="62" cy="88" r="19" fill="none" stroke="url(#tealGrip)" strokeWidth="8" />
            <circle cx="62" cy="88" r="13" fill="#ffffff" fillOpacity="0.35" />
          </g>

          {/* Golden Center Pivot */}
          <circle cx="120" cy="122" r="8" fill="url(#goldPivot)" stroke="#ffffff" strokeWidth="2" />
          <circle cx="120" cy="122" r="2.5" fill="#78350f" />
        </g>

        {/* Floating Shimmer Sparkles (No Text) */}
        <g className="anim-twinkle">
          <path d="M214 68 L218 80 L230 84 L218 88 L214 100 L210 88 L198 84 L210 80 Z" fill="#f59e0b" />
        </g>
        <g className="anim-twinkle" style={{ animationDelay: "0.7s" }}>
          <path d="M52 46 L55 54 L63 57 L55 60 L52 68 L49 60 L41 57 L49 54 Z" fill="#14b8a6" />
        </g>
        <circle cx="204" cy="196" r="5" fill="#f59e0b" opacity="0.65" />
        <circle cx="44" cy="202" r="4" fill="#14b8a6" opacity="0.55" />
      </svg>
    </div>
  );
}

export function HeroWomensMakeupArt() {
  return (
    <div
      className="pointer-events-none select-none w-52 xl:w-64 h-64 flex items-center justify-center anim-float"
      style={{ animationDelay: "0.8s" }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 260 260" className="w-full h-full drop-shadow-xl">
        <defs>
          <radialGradient id="womensAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="roseGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fecdd3" />
            <stop offset="50%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>
          <linearGradient id="goldTrim" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
          <linearGradient id="brushHair" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fda4af" />
            <stop offset="60%" stopColor="#be185d" />
            <stop offset="100%" stopColor="#4c0519" />
          </linearGradient>
        </defs>

        {/* Soft circular glow */}
        <circle cx="130" cy="130" r="115" fill="url(#womensAura)" />
        <circle
          cx="130"
          cy="130"
          r="94"
          fill="none"
          stroke="#f43f5e"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />

        {/* Compact Mirror Circle (Background Accent) */}
        <g transform="translate(42, 72)">
          <circle cx="52" cy="52" r="46" fill="#fff1f2" stroke="url(#goldTrim)" strokeWidth="4" />
          <circle cx="52" cy="52" r="37" fill="#ffe4e6" />
          <path d="M 32 42 L 64 24" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
          <path d="M 38 62 L 74 42" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
        </g>

        {/* Glossy Lipstick Tube */}
        <g transform="translate(154, 118) rotate(12)">
          <rect x="0" y="34" width="32" height="58" rx="6" fill="#881337" />
          <rect x="2" y="18" width="28" height="20" rx="3" fill="url(#goldTrim)" />
          <path d="M 6 18 L 6 -6 C 6 -16, 26 -24, 26 -8 L 26 18 Z" fill="#e11d48" />
          <path d="M 10 -4 L 18 -10" stroke="#fecdd3" strokeWidth="2.5" strokeLinecap="round" />
        </g>

        {/* Animated Sweeping Makeup Brush */}
        <g className="anim-brush-sweep">
          <g transform="translate(82, 54) rotate(-26)">
            {/* Plush Bristles */}
            <path d="M 0 38 C -10 10, 6 -14, 24 -14 C 42 -14, 58 10, 48 38 Z" fill="url(#brushHair)" />
            <path d="M 8 34 C 4 14, 14 0, 24 -2" stroke="#fecdd3" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.7" />
            {/* Rose-gold Ferrule */}
            <rect x="8" y="36" width="32" height="24" rx="4" fill="url(#goldTrim)" />
            {/* Sleek Handle */}
            <rect x="13" y="58" width="22" height="94" rx="11" fill="url(#roseGold)" />
          </g>
        </g>

        {/* Floating Rose & Gold Shimmer Sparkles (No Text) */}
        <g className="anim-twinkle">
          <path d="M72 44 L76 55 L87 59 L76 63 L72 74 L68 63 L57 59 L68 55 Z" fill="#f43f5e" />
        </g>
        <g className="anim-twinkle" style={{ animationDelay: "0.9s" }}>
          <path d="M196 58 L200 68 L210 72 L200 76 L196 86 L192 76 L182 72 L192 68 Z" fill="#f59e0b" />
        </g>
        <g className="anim-twinkle" style={{ animationDelay: "1.4s" }}>
          <path d="M56 188 L59 195 L66 198 L59 201 L56 208 L53 201 L46 198 L53 195 Z" fill="#ec4899" />
        </g>
        <circle cx="144" cy="48" r="5" fill="#fb7185" opacity="0.65" />
        <circle cx="212" cy="186" r="4" fill="#d97706" opacity="0.55" />
      </svg>
    </div>
  );
}
