import { memo, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AREAS, chipCentre, describeBet, H, rectFor, SPOTS, spotRect, V } from './boardLayout'
import { colorOf } from './rules'
import Chip from './Chip'
import { cn } from '../../design/ui/cn'

const pct = (v, total) => `${(v / total) * 100}%`

function Diamond({ color }) {
  return (
    <svg viewBox="0 0 40 24" className="h-[58%] max-h-7 w-auto" aria-hidden="true">
      <path d="M20 1 39 12 20 23 1 12Z" fill={color === 'red' ? '#b3303e' : '#1b2b24'} stroke="#fff" strokeWidth="2" />
    </svg>
  )
}

/**
 * The betting table. `bets` maps bet key → coins. Clicking an area or a
 * line/corner spot calls onBet(key); right-click calls onClear(key).
 */
function RouletteBoard({ bets, onBet, onClear, onHover, vertical, disabled, result, resultBets, chipSize = 30, className }) {
  const dims = vertical ? V : H
  const [hover, setHoverState] = useState(null)
  const setHover = (item) => {
    setHoverState(item)
    onHover?.(item?.key ?? null)
  }
  const covered = useMemo(() => new Set(hover?.numbers ?? []), [hover])
  const winning = result?.number ?? null
  const outcomeOf = useMemo(() => new Map((resultBets ?? []).map((b) => [b.key, b])), [resultBets])

  const place = (e, item) => {
    e.preventDefault()
    if (!disabled) onBet(item.key)
  }
  const clear = (e, item) => {
    e.preventDefault()
    if (!disabled) onClear(item.key)
  }
  const hoverOn = (item) => !disabled && setHover(item)

  const box = (r) => ({ left: pct(r.x, dims.w), top: pct(r.y, dims.h), width: pct(r.w, dims.w), height: pct(r.h, dims.h) })

  return (
    <div
      className={cn('relative w-full select-none touch-manipulation', className)}
      style={{ aspectRatio: vertical ? '5 / 8.4' : `${H.w} / ${H.h}` }}
      onMouseLeave={() => setHover(null)}
      role="group"
      aria-label="Betting table"
    >
      <div className="absolute inset-0 overflow-hidden rounded-2xl border-[3px] border-[#6b4124] bg-[radial-gradient(ellipse_at_50%_40%,#1c7f5d,#0f4a38)] shadow-[inset_0_0_0_1.5px_rgb(217_184_115/0.45),inset_0_0_60px_rgb(4_14_10/0.4),0_20px_48px_-20px_rgb(4_14_10/0.9)]" />

      {/* Table areas */}
      {AREAS.map((a) => {
        const r = rectFor(a, vertical)
        const isNum = a.kind === 'number' || a.kind === 'zero'
        const n = a.numbers[0]
        const lit = covered.size > 0 && a.numbers.every((x) => covered.has(x)) && isNum
        const hit = winning != null && isNum && n === winning
        const areaWon = winning != null && !isNum && a.numbers.includes(winning)
        return (
          <button
            key={a.key}
            type="button"
            disabled={disabled}
            onClick={(e) => place(e, a)}
            onContextMenu={(e) => clear(e, a)}
            onMouseEnter={() => hoverOn(a)}
            onFocus={() => hoverOn(a)}
            aria-label={`${describeBet(a.key)}${bets.get(a.key) ? `, ${bets.get(a.key)} coins placed` : ''}`}
            className={cn(
              'absolute flex items-center justify-center border border-white/40 font-bold text-white transition-[background-color,box-shadow] disabled:cursor-default',
              a.kind === 'zero' && (vertical ? 'rounded-t-xl' : 'rounded-l-xl'),
              !disabled && 'hover:brightness-125',
            )}
            style={box(r)}
          >
            {isNum ? (
              <span
                className={cn(
                  'grid place-items-center rounded-full tabular-nums',
                  vertical ? 'h-[62%] w-auto aspect-square text-sm' : 'aspect-square w-[72%] text-[clamp(0.7rem,1.35vw,1.05rem)]',
                  a.kind === 'zero' && (vertical ? 'h-[62%]' : 'w-[72%]'),
                )}
                style={{ background: colorOf(n) === 'red' ? '#b3303e' : colorOf(n) === 'black' ? '#1b2b24' : '#1e7a4f' }}
              >
                {a.label}
              </span>
            ) : a.kind === 'red' || a.kind === 'black' ? (
              <Diamond color={a.kind} />
            ) : (
              <span className={cn('text-[clamp(0.65rem,1.2vw,0.95rem)] uppercase tracking-wide', vertical && 'origin-center -rotate-90 whitespace-nowrap text-xs')}>
                {a.label}
              </span>
            )}
            {(lit || (hover && !isNum && hover.key === a.key)) && <span className="pointer-events-none absolute inset-0 bg-gold-200/35" />}
            {areaWon && <span className="pointer-events-none absolute inset-0 animate-pulse bg-gold-200/30" />}
            {hit && (
              <motion.span
                layoutId="win-ring"
                className="pointer-events-none absolute inset-0.5 rounded-lg ring-4 ring-gold-300 shadow-[0_0_24px_rgb(217_184_115/0.9)]"
                initial={{ opacity: 0, scale: 1.4 }}
                animate={{ opacity: 1, scale: 1 }}
              />
            )}
          </button>
        )
      })}

      {/* Line and corner spots (split, street, corner, six line, trio, first four) */}
      {SPOTS.map((s) => {
        const r = spotRect(s, vertical)
        return (
          <button
            key={s.key}
            type="button"
            disabled={disabled}
            onClick={(e) => place(e, s)}
            onContextMenu={(e) => clear(e, s)}
            onMouseEnter={() => hoverOn(s)}
            onFocus={() => hoverOn(s)}
            aria-label={describeBet(s.key)}
            className="absolute z-10 rounded-full focus-visible:bg-gold-300/60 disabled:cursor-default"
            style={box(r)}
          >
            {hover?.key === s.key && <span className="absolute inset-[15%] rounded-full bg-gold-300/80" />}
          </button>
        )
      })}

      {/* Chips */}
      <div className="pointer-events-none absolute inset-0 z-20">
        <AnimatePresence>
          {[...bets].map(([key, amount]) => {
            const c = chipCentre(key, vertical)
            const res = outcomeOf.get(key)
            const lost = res && res.win === 0
            return (
              <motion.div
                key={key}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: pct(c.x, dims.w), top: pct(c.y, dims.h) }}
                initial={{ scale: 0.4, opacity: 0, y: -14 }}
                animate={{ scale: 1, opacity: lost ? 0.25 : 1, y: 0 }}
                exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 520, damping: 26 }}
              >
                <Chip value={amount} size={chipSize} />
                {res?.win > 0 && (
                  <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gold-300 px-1.5 text-[10px] font-extrabold text-ink-950 shadow">
                    +{res.win.toLocaleString('en-US')}
                  </span>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>

    </div>
  )
}

export default memo(RouletteBoard)
