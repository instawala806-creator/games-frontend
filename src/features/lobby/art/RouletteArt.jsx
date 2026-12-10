import { useId } from 'react'

const SEGMENTS = 37 // European wheel: 0 + 1..36
const CX = 160
const CY = 104
const R_OUT = 84
const R_IN = 54

function wedge(i) {
  const a0 = (i / SEGMENTS) * Math.PI * 2 - Math.PI / 2
  const a1 = ((i + 1) / SEGMENTS) * Math.PI * 2 - Math.PI / 2
  const p = (r, a) => `${(CX + r * Math.cos(a)).toFixed(2)} ${(CY + r * Math.sin(a)).toFixed(2)}`
  return `M${p(R_IN, a0)} L${p(R_OUT, a0)} A${R_OUT} ${R_OUT} 0 0 1 ${p(R_OUT, a1)} L${p(R_IN, a1)} A${R_IN} ${R_IN} 0 0 0 ${p(R_IN, a0)}Z`
}

const WEDGES = Array.from({ length: SEGMENTS }, (_, i) => ({
  d: wedge(i),
  fill: i === 0 ? '#17a36b' : i % 2 ? '#e0164f' : '#2443c4',
}))

// Original illustration: a European-style wheel seen from above.
export default function RouletteArt({ className }) {
  const id = useId()
  const g = (n) => `${id}-${n}`
  return (
    <svg viewBox="0 0 320 200" className={className} role="img" aria-label="Roulette wheel with a ball in the green pocket">
      <defs>
        <linearGradient id={g('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3d1" />
          <stop offset="0.5" stopColor="#e4b246" />
          <stop offset="1" stopColor="#6f4c10" />
        </linearGradient>
        <radialGradient id={g('bowl')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.7" stopColor="#7420b4" />
          <stop offset="1" stopColor="#3520a3" />
        </radialGradient>
        <radialGradient id={g('cone')} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#9a4dff" />
          <stop offset="1" stopColor="#4a1ab0" />
        </radialGradient>
        <filter id={g('glow')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      <circle cx={CX} cy={CY} r="98" fill="#3ef0ff" opacity="0.35" filter={`url(#${g('glow')})`} />
      <circle cx={CX} cy={CY} r="96" fill={`url(#${g('bowl')})`} stroke={`url(#${g('gold')})`} strokeWidth="3" />
      {WEDGES.map((w, i) => (
        <path key={i} d={w.d} fill={w.fill} stroke="#e4b246" strokeWidth="0.6" strokeOpacity="0.7" />
      ))}
      <circle cx={CX} cy={CY} r={R_OUT} fill="none" stroke={`url(#${g('gold')})`} strokeWidth="2" />
      <circle cx={CX} cy={CY} r={R_IN} fill={`url(#${g('cone')})`} stroke={`url(#${g('gold')})`} strokeWidth="2" />

      {/* turret */}
      <g stroke={`url(#${g('gold')})`} strokeWidth="4" strokeLinecap="round">
        <line x1={CX - 30} y1={CY} x2={CX + 30} y2={CY} />
        <line x1={CX} y1={CY - 30} x2={CX} y2={CY + 30} />
      </g>
      <circle cx={CX} cy={CY} r="11" fill={`url(#${g('gold')})`} />
      <circle cx={CX - 3} cy={CY - 3} r="3" fill="#fff3d1" />

      {/* ball resting in the green pocket */}
      <circle cx={CX + 3} cy={CY - 74} r="5.5" fill="#f5f2ff" />
      <circle cx={CX + 1.5} cy={CY - 75.5} r="1.8" fill="#fff" />
    </svg>
  )
}
