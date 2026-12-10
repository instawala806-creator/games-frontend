import { memo, useMemo, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { colorOf, WHEEL_ORDER } from './rules'
import { CALL_BETS, neighboursOf } from './callBets'
import { cn } from '../../design/ui/cn'

// Racetrack: the wheel's numbers laid out on an oval in wheel order, with the
// classic sectors inside. Tap a number for a neighbours bet, tap a sector
// for its call bet. Everything expands into normal table bets.

const VW = 1000
const VH = 330
const CY = VH / 2
const X0 = 175 // straight section from X0 to X1
const X1 = 825
const RAD = 128 // radius of the number lane
const INNER = 92 // radius of the inner area
const CELL_R = 25
const FILL = { red: '#b3303e', black: '#1b2b24', green: '#1e7a4f' }

// Point at distance d along the lane, clockwise from the right-hand end.
function lanePoint(d) {
  const straight = X1 - X0
  const arc = Math.PI * RAD
  const total = 2 * straight + 2 * arc
  d = ((d % total) + total) % total
  if (d < arc / 2) {
    const a = d / RAD
    return { x: X1 + Math.cos(a) * RAD, y: CY + Math.sin(a) * RAD }
  }
  d -= arc / 2
  if (d < straight) return { x: X1 - d, y: CY + RAD }
  d -= straight
  if (d < arc) {
    const a = Math.PI / 2 + d / RAD
    return { x: X0 + Math.cos(a) * RAD, y: CY + Math.sin(a) * RAD }
  }
  d -= arc
  if (d < straight) return { x: X0 + d, y: CY - RAD }
  d -= straight
  const a = -Math.PI / 2 + d / RAD
  return { x: X1 + Math.cos(a) * RAD, y: CY + Math.sin(a) * RAD }
}

const TOTAL = 2 * (X1 - X0) + 2 * Math.PI * RAD
const CELLS = WHEEL_ORDER.map((n, i) => ({ n, ...lanePoint((i * TOTAL) / 37) }))

const SECTION_OF = new Map()
for (const id of ['voisins', 'tiers', 'orphelins']) for (const n of CALL_BETS[id].numbers) SECTION_OF.set(n, id)

// Divider x-positions on the top and bottom edges, where the sector changes.
function dividers() {
  const edge = (top) =>
    CELLS.filter((c) => (top ? c.y < CY - RAD + 1 : c.y > CY + RAD - 1)).sort((a, b) => a.x - b.x)
  const find = (row, from, to) => {
    for (let i = 0; i < row.length - 1; i++) {
      const a = SECTION_OF.get(row[i].n)
      const b = SECTION_OF.get(row[i + 1].n)
      if (a === from && b === to) return (row[i].x + row[i + 1].x) / 2
    }
    return null
  }
  const top = edge(true)
  const bottom = edge(false)
  return {
    tierOrphTop: find(top, 'tiers', 'orphelins') ?? 330,
    tierOrphBottom: find(bottom, 'tiers', 'orphelins') ?? 330,
    orphVoisTop: find(top, 'orphelins', 'voisins') ?? 700,
    orphVoisBottom: find(bottom, 'orphelins', 'voisins') ?? 700,
  }
}
const D = dividers()
const T = CY - INNER
const B = CY + INNER
const SECTIONS = [
  { id: 'tiers', points: [[0, T], [D.tierOrphTop, T], [D.tierOrphBottom, B], [0, B]], label: { x: (X0 + Math.min(D.tierOrphTop, D.tierOrphBottom)) / 2 } },
  {
    id: 'orphelins',
    points: [[D.tierOrphTop, T], [D.orphVoisTop, T], [D.orphVoisBottom, B], [D.tierOrphBottom, B]],
    label: { x: (D.tierOrphTop + D.tierOrphBottom + D.orphVoisTop + D.orphVoisBottom) / 4 },
  },
  { id: 'voisins', points: [[D.orphVoisTop, T], [X1 - 8, T], [X1 - 8, B], [D.orphVoisBottom, B]], label: { x: (Math.max(D.orphVoisTop, D.orphVoisBottom) + X1) / 2 - 6 } },
  { id: 'zero', points: [[X1 - 8, T], [VW, T], [VW, B], [X1 - 8, B]], label: { x: X1 + 38 } },
]

function Racetrack({ onCall, onNeighbours, covered, disabled, neighbours, setNeighbours, vertical, className }) {
  // Phones: the same oval turned upright, with the text kept level.
  const level = (x, y) => (vertical ? `rotate(-90 ${x} ${y})` : undefined)
  const [hover, setHover] = useState(null) // { kind: 'n' | 's', id }
  const lit = useMemo(() => {
    if (!hover) return new Set()
    return new Set(hover.kind === 'n' ? neighboursOf(hover.id, neighbours) : CALL_BETS[hover.id].numbers)
  }, [hover, neighbours])

  const act = (fn) => (e) => {
    e.preventDefault()
    if (!disabled) fn()
  }

  return (
    <div className={cn('select-none', className)}>
      <svg
        viewBox={vertical ? `0 0 ${VH} ${VW}` : `0 0 ${VW} ${VH}`}
        className={cn('touch-manipulation', vertical ? 'mx-auto w-[min(100%,250px)]' : 'w-full')}
        role="group"
        aria-label="Racetrack"
        onMouseLeave={() => setHover(null)}
      >
        <g transform={vertical ? `translate(${VH} 0) rotate(90)` : undefined}>
        <defs>
          <clipPath id="rt-inner">
            <rect x={X0 - INNER} y={T} width={X1 - X0 + 2 * INNER} height={2 * INNER} rx={INNER} />
          </clipPath>
          <radialGradient id="rt-felt" cx="50%" cy="40%" r="70%">
            <stop offset="0" stopColor="#1c7f5d" />
            <stop offset="1" stopColor="#0f4a38" />
          </radialGradient>
        </defs>

        {/* Lane */}
        <rect x={X0 - RAD - 34} y={CY - RAD - 34} width={X1 - X0 + 2 * RAD + 68} height={2 * RAD + 68} rx={RAD + 34} fill="url(#rt-felt)" stroke="#c08e3c" strokeWidth="4" />

        {/* Inner sectors */}
        <g clipPath="url(#rt-inner)">
          {SECTIONS.map((s) => {
            const on = hover?.kind === 's' && hover.id === s.id
            return (
              <g key={s.id}>
                <polygon
                  points={s.points.map((p) => p.join(',')).join(' ')}
                  fill={on ? 'rgb(217 184 115 / 0.35)' : 'rgb(10 40 32 / 0.55)'}
                  stroke="#ffffff"
                  strokeOpacity="0.55"
                  strokeWidth="2.5"
                  className={cn(!disabled && 'cursor-pointer')}
                  onClick={act(() => onCall(s.id))}
                  onMouseEnter={() => setHover({ kind: 's', id: s.id })}
                >
                  <title>{`${CALL_BETS[s.id].name}: ${CALL_BETS[s.id].about}`}</title>
                </polygon>
                <text x={s.label.x} y={CY + 10} transform={level(s.label.x, CY)} textAnchor="middle" className="pointer-events-none fill-white text-[30px] font-bold uppercase" style={{ letterSpacing: 1 }}>
                  {CALL_BETS[s.id].short}
                </text>
              </g>
            )
          })}
        </g>
        <rect x={X0 - INNER} y={T} width={X1 - X0 + 2 * INNER} height={2 * INNER} rx={INNER} fill="none" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="3" className="pointer-events-none" />

        {/* Number lane */}
        {CELLS.map(({ n, x, y }) => {
          const on = lit.has(n)
          const centre = hover?.kind === 'n' && hover.id === n
          return (
            <g
              key={n}
              className={cn(!disabled && 'cursor-pointer')}
              onClick={act(() => onNeighbours(n))}
              onMouseEnter={() => setHover({ kind: 'n', id: n })}
              role="button"
              aria-label={`${n} and ${neighbours} neighbours each side`}
            >
              <circle cx={x} cy={y} r={CELL_R + 6} fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={CELL_R}
                fill={FILL[colorOf(n)]}
                stroke={on ? '#d9b873' : '#ffffff'}
                strokeWidth={on ? 6 : 2}
                opacity={hover && !on ? 0.55 : 1}
              />
              <text x={x} y={y + 9} transform={level(x, y)} textAnchor="middle" className="pointer-events-none fill-white text-[25px] font-extrabold">
                {n}
              </text>
              {covered.has(n) && <circle cx={x + CELL_R * 0.75} cy={y - CELL_R * 0.75} r="8" fill="#d9b873" stroke="#0f2a20" strokeWidth="2.5" className="pointer-events-none" />}
              {centre && <circle cx={x} cy={y} r={CELL_R + 9} fill="none" stroke="#d9b873" strokeWidth="3" strokeDasharray="6 5" className="pointer-events-none" />}
            </g>
          )
        })}
        </g>
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">Neighbours</span>
          <button
            type="button"
            onClick={() => setNeighbours((v) => Math.max(1, v - 1))}
            disabled={neighbours <= 1}
            className="grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-white/10 text-white disabled:opacity-35"
            aria-label="Fewer neighbours"
          >
            <Minus size={14} />
          </button>
          <output className="w-5 text-center font-bold tabular-nums text-gold-200" aria-live="polite">
            {neighbours}
          </output>
          <button
            type="button"
            onClick={() => setNeighbours((v) => Math.min(4, v + 1))}
            disabled={neighbours >= 4}
            className="grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-white/10 text-white disabled:opacity-35"
            aria-label="More neighbours"
          >
            <Plus size={14} />
          </button>
        </div>
        <p className="text-xs text-haze">
          {hover?.kind === 's'
            ? `${CALL_BETS[hover.id].name}: ${CALL_BETS[hover.id].about}`
            : hover?.kind === 'n'
              ? `${hover.id} + ${neighbours} each side: ${neighboursOf(hover.id, neighbours).join(', ')} (${neighbours * 2 + 1} chips)`
              : 'Tap a number for neighbours, or a sector for a call bet.'}
        </p>
      </div>
    </div>
  )
}

export default memo(Racetrack)
