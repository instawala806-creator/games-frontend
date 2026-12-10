import { useId } from 'react'

function Card({ x, y, rotate, rank, suit, red, gradId }) {
  const ink = red ? '#c4143f' : '#1a1030'
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect x="-38" y="-54" width="76" height="108" rx="9" fill="#1f1170" opacity="0.4" transform="translate(4 6)" />
      <rect x="-38" y="-54" width="76" height="108" rx="9" fill={`url(#${gradId})`} stroke="#e4b246" strokeWidth="1.4" />
      <rect x="-32" y="-48" width="64" height="96" rx="6" fill="none" stroke="#e4b246" strokeOpacity="0.35" />
      <text x="-26" y="-28" fill={ink} fontFamily="Cinzel Variable, Georgia, serif" fontWeight="800" fontSize="18">
        {rank}
      </text>
      <text x="-26" y="-12" fill={ink} fontSize="14">
        {suit}
      </text>
      <text x="0" y="16" fill={ink} fontSize="46" textAnchor="middle">
        {suit}
      </text>
      <g transform="rotate(180)">
        <text x="-26" y="-28" fill={ink} fontFamily="Cinzel Variable, Georgia, serif" fontWeight="800" fontSize="18">
          {rank}
        </text>
      </g>
    </g>
  )
}

function Chip({ cx, cy, color }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy + 3} rx="24" ry="8" fill="#1f1170" opacity="0.45" />
      <ellipse cx={cx} cy={cy} rx="24" ry="8" fill={color} stroke="#fff3d1" strokeWidth="1" />
      <ellipse cx={cx} cy={cy} rx="15" ry="4.5" fill="none" stroke="#fff3d1" strokeDasharray="4 3" strokeWidth="1.4" />
    </g>
  )
}

// Original illustration: a two-card twenty-one with a chip stack.
export default function BlackjackArt({ className }) {
  const id = useId()
  const g = (n) => `${id}-${n}`
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="An ace and a king, totalling twenty-one, beside a stack of chips">
      <defs>
        <linearGradient id={g('card')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#efe6d2" />
        </linearGradient>
        <radialGradient id={g('felt')} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#12b38f" stopOpacity="0.85" />
          <stop offset="1" stopColor="#4a1ab0" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="160" cy="110" rx="150" ry="88" fill={`url(#${g('felt')})`} />
      <path d="M40 168 Q160 120 280 168" fill="none" stroke="#e4b246" strokeOpacity="0.4" strokeDasharray="3 5" />

      <Card x={128} y={96} rotate={-12} rank="A" suit="♠" gradId={g('card')} />
      <Card x={182} y={92} rotate={10} rank="K" suit="♥" red gradId={g('card')} />

      {[0, 1, 2, 3].map((i) => (
        <Chip key={i} cx={262} cy={160 - i * 7} color={i % 2 ? '#7a3ff0' : '#c8932a'} />
      ))}
      {[0, 1].map((i) => (
        <Chip key={`b${i}`} cx={58} cy={162 - i * 7} color={i % 2 ? '#c4143f' : '#7a3ff0'} />
      ))}

      <text x="160" y="190" textAnchor="middle" fontFamily="Cinzel Variable, Georgia, serif" fontWeight="700" fontSize="13" letterSpacing="4" fill="#f4cd72">
        TWENTY · ONE
      </text>
    </svg>
  )
}
