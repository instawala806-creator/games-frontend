import { useId } from 'react'

// Original illustration: a three-window reel cabinet with a lit payline.
export default function SlotArt({ className }) {
  const id = useId()
  const g = (n) => `${id}-${n}`
  const reels = [40, 124, 208]
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="Slot reels showing a cherry, a seven and a diamond">
      <defs>
        <linearGradient id={g('gold')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d1" />
          <stop offset="0.5" stopColor="#e4b246" />
          <stop offset="1" stopColor="#7a5312" />
        </linearGradient>
        <linearGradient id={g('reel')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b26b0" />
          <stop offset="0.5" stopColor="#f4efff" />
          <stop offset="1" stopColor="#3b26b0" />
        </linearGradient>
        <radialGradient id={g('cherry')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ff8fb3" />
          <stop offset="0.5" stopColor="#e0164f" />
          <stop offset="1" stopColor="#6d0623" />
        </radialGradient>
        <linearGradient id={g('gem')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d7fbff" />
          <stop offset="0.5" stopColor="#3ee8ff" />
          <stop offset="1" stopColor="#3d6bff" />
        </linearGradient>
        <filter id={g('glow')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {/* cabinet */}
      <rect x="18" y="26" width="284" height="150" rx="22" fill="#4a1fc0" stroke={`url(#${g('gold')})`} strokeWidth="2.5" />
      {/* marquee lights */}
      {Array.from({ length: 13 }, (_, i) => (
        <circle key={i} cx={46 + i * 19} cy="17" r="3.2" fill={i % 2 ? '#ff3fa4' : '#f4cd72'} opacity="0.9" />
      ))}

      {reels.map((x) => (
        <rect key={x} x={x} y="44" width="72" height="114" rx="12" fill={`url(#${g('reel')})`} stroke="#c58bff" />
      ))}

      {/* payline */}
      <rect x="30" y="98" width="260" height="6" rx="3" fill="#ff3fa4" filter={`url(#${g('glow')})`} opacity="0.8" />
      <rect x="30" y="100" width="260" height="2" rx="1" fill="#ffd1e8" />

      {/* faded symbols above / below */}
      <g opacity="0.22" fill="#6d22d6" fontFamily="Cinzel Variable, Georgia, serif" fontWeight="700" fontSize="22" textAnchor="middle">
        <text x="76" y="68">7</text>
        <text x="160" y="68">◆</text>
        <text x="244" y="68">♥</text>
        <text x="76" y="150">◆</text>
        <text x="160" y="150">♣</text>
        <text x="244" y="150">7</text>
      </g>

      {/* cherry */}
      <g transform="translate(76 101)">
        <path d="M-2 -6 C 0 -20, 6 -26, 14 -30 M4 -4 C 6 -16, 10 -24, 14 -30" stroke="#5bd36b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <path d="M14 -30 c 6 -4 14 -2 16 4 c -6 2 -12 1 -16 -4Z" fill="#5bd36b" />
        <circle cx="-8" cy="4" r="11" fill={`url(#${g('cherry')})`} />
        <circle cx="10" cy="7" r="11" fill={`url(#${g('cherry')})`} />
        <circle cx="-12" cy="0" r="3" fill="#fff" opacity="0.6" />
        <circle cx="6" cy="3" r="3" fill="#fff" opacity="0.6" />
      </g>

      {/* seven */}
      <text
        x="160"
        y="117"
        textAnchor="middle"
        fontFamily="Cinzel Variable, Georgia, serif"
        fontWeight="800"
        fontSize="48"
        fill={`url(#${g('gold')})`}
        stroke="#6f4c10"
        strokeWidth="1"
      >
        7
      </text>

      {/* diamond */}
      <g transform="translate(244 101)">
        <polygon points="-20,-8 -10,-20 10,-20 20,-8 0,20" fill={`url(#${g('gem')})`} stroke="#e8fdff" strokeWidth="1" />
        <polyline points="-20,-8 20,-8" stroke="#e8fdff" strokeWidth="0.8" fill="none" opacity="0.8" />
        <polyline points="-10,-20 -6,-8 0,20 6,-8 10,-20" stroke="#e8fdff" strokeWidth="0.8" fill="none" opacity="0.7" />
      </g>

      {/* lever */}
      <rect x="304" y="70" width="5" height="54" rx="2.5" fill={`url(#${g('gold')})`} />
      <circle cx="306.5" cy="64" r="8" fill={`url(#${g('cherry')})`} />
    </svg>
  )
}
