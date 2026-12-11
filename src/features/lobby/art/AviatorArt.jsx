import { useId } from 'react'

// Original illustration: a paper-brass plane climbing a multiplier curve
// before the round cashes out.
const CURVE = 'M26 168 C 96 166, 150 146, 192 110 C 228 79, 252 48, 266 28'
const AREA = `${CURVE} L266 176 L26 176 Z`

export default function AviatorArt({ className }) {
  const id = useId()
  const g = (n) => `${id}-${n}`
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="A plane climbing a rising multiplier curve">
      <defs>
        <linearGradient id={g('gold')} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#8a5e14" />
          <stop offset="0.5" stopColor="#c08e3c" />
          <stop offset="1" stopColor="#f7edd6" />
        </linearGradient>
        <linearGradient id={g('under')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c08e3c" stopOpacity="0.38" />
          <stop offset="1" stopColor="#c08e3c" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={g('sky')} cx="0.3" cy="0.12" r="0.95">
          <stop offset="0" stopColor="#1c4534" />
          <stop offset="1" stopColor="#0a1d16" />
        </radialGradient>
        <filter id={g('glow')} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      {/* night sky inside a brass bezel */}
      <rect x="14" y="14" width="292" height="174" rx="20" fill={`url(#${g('sky')})`} stroke={`url(#${g('gold')})`} strokeWidth="2" />

      {/* warm glow off the horizon */}
      <ellipse cx="150" cy="188" rx="130" ry="34" fill="#c08e3c" opacity="0.14" filter={`url(#${g('glow')})`} />

      {/* altitude grid */}
      <g stroke="#a3734a" strokeOpacity="0.16" strokeWidth="1">
        {[52, 86, 120, 154].map((y) => (
          <line key={y} x1="26" y1={y} x2="294" y2={y} />
        ))}
        {[80, 134, 188, 242].map((x) => (
          <line key={x} x1={x} y1="26" x2={x} y2="176" />
        ))}
      </g>

      {/* stars */}
      <g fill="#f7edd6">
        {[
          [62, 44, 1.4],
          [104, 32, 1],
          [228, 58, 1.2],
          [272, 96, 1],
          [150, 48, 0.9],
        ].map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} opacity={0.45} />
        ))}
      </g>

      {/* the climb */}
      <path d={AREA} fill={`url(#${g('under')})`} />
      <path d={CURVE} fill="none" stroke="#c08e3c" strokeWidth="7" strokeLinecap="round" opacity="0.35" filter={`url(#${g('glow')})`} />
      <path d={CURVE} fill="none" stroke={`url(#${g('gold')})`} strokeWidth="3.2" strokeLinecap="round" />

      {/* plane at the head of the curve, trailing vapour */}
      <g transform="translate(266 28) rotate(-34)">
        <path d="M-40 0 L-20 0" stroke="#f7edd6" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 6" />
        <path d="M-18 0 L16 -9 L16 9 Z" fill={`url(#${g('gold')})`} stroke="#4f3612" strokeWidth="0.9" strokeLinejoin="round" />
        <path d="M-18 0 L3 0 L-8 11 Z" fill="#8a5e14" opacity="0.9" />
        <circle cx="8" cy="0" r="2" fill="#0a1d16" opacity="0.5" />
      </g>

      {/* live multiplier */}
      <g transform="translate(46 54)">
        <rect x="-10" y="-20" width="92" height="38" rx="12" fill="#0a1d16" opacity="0.72" stroke="#c08e3c" strokeOpacity="0.5" />
        <text x="36" y="7" textAnchor="middle" fontFamily="Cinzel Variable, Georgia, serif" fontWeight="800" fontSize="23" fill={`url(#${g('gold')})`}>
          ×2.47
        </text>
      </g>

      {/* where the player's auto cash-out sits */}
      <line x1="26" y1="132" x2="294" y2="132" stroke="#52b07e" strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="5 5" />
      <text x="290" y="145" textAnchor="end" fontFamily="Cinzel Variable, Georgia, serif" fontWeight="700" fontSize="9" letterSpacing="2.5" fill="#52b07e">
        CASH OUT
      </text>
    </svg>
  )
}
