import { useEffect, useMemo, useRef } from 'react'
import { X } from 'lucide-react'
import { paintSymbols } from './symbols'
import { LINE_COLORS, REELS, ROWS } from './SlotScene'
import { formatCoins } from '../../lib/api'

const NAMES = { cherry: 'Cherry', lemon: 'Lemon', grape: 'Grape', bell: 'Bell', seven: 'Seven', wild: 'Wild', diamond: 'Diamond' }
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`

function PaylineDiagram({ line, index }) {
  const color = hex(LINE_COLORS[index % LINE_COLORS.length])
  const pts = line.map((row, reel) => `${reel * 20 + 10},${row * 20 + 10}`).join(' ')
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg viewBox={`0 0 ${REELS * 20} ${ROWS * 20}`} className="w-full max-w-28 rounded-lg bg-white/10">
        {Array.from({ length: REELS * ROWS }, (_, k) => (
          <rect key={k} x={(k % REELS) * 20 + 2} y={Math.floor(k / REELS) * 20 + 2} width="16" height="16" rx="3" fill="rgb(255 255 255 / 0.08)" />
        ))}
        <polyline points={pts} fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <figcaption className="text-xs font-semibold" style={{ color }}>
        Line {index + 1}
      </figcaption>
    </figure>
  )
}

export default function PaytableDialog({ open, onClose, config, bet }) {
  const ref = useRef(null)
  const images = useMemo(() => {
    const canvases = paintSymbols(128)
    return Object.fromEntries(Object.entries(canvases).map(([k, c]) => [k, c.toDataURL()]))
  }, [])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const lineBet = bet / config.paylines.length
  const paying = Object.entries(config.paytable).sort((a, b) => (b[1][5] ?? 0) - (a[1][5] ?? 0))

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby="paytable-title"
      className="m-auto max-h-[90dvh] w-[min(56rem,94vw)] overflow-y-auto rounded-3xl border border-white/20 bg-ink-900/95 p-0 text-white shadow-glow-plum backdrop:bg-ink-950/70 backdrop:backdrop-blur-sm"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-ink-900/95 px-6 py-4">
        <h2 id="paytable-title" className="font-display text-2xl font-semibold text-gold-100">
          Paytable &amp; rules
        </h2>
        <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close paytable">
          <X size={20} />
        </button>
      </div>

      <div className="space-y-8 p-6">
        <p className="text-sm text-haze">
          Payouts below are for your current bet of <strong className="text-white">{formatCoins(bet)}</strong> coins (
          {formatCoins(lineBet)} per line). Line wins pay left to right on adjacent reels, starting from reel 1. Only the
          highest win per line is paid.
        </p>

        <section>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.2em] text-gold-300">Line pays</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {paying.map(([sym, pays]) => (
              <div key={sym} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-3">
                <img src={images[sym]} alt={NAMES[sym] ?? sym} className="h-16 w-16 shrink-0 rounded-xl bg-white/90 p-1" />
                <div className="flex-1">
                  <p className="font-display font-semibold text-gold-100">{NAMES[sym] ?? sym}</p>
                  <dl className="mt-1 grid grid-cols-3 gap-1 text-sm">
                    {[5, 4, 3].map((n) => (
                      <div key={n}>
                        <dt className="text-xs text-haze">{n} in a row</dt>
                        <dd className="font-semibold tabular-nums">{formatCoins((pays[n] ?? 0) * lineBet)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <div className="flex gap-4 rounded-2xl border border-neon-pink/40 bg-neon-pink/10 p-4">
            <img src={images[config.wild]} alt="Wild" className="h-16 w-16 shrink-0 rounded-xl bg-white/90 p-1" />
            <p className="text-sm text-haze">
              <strong className="block font-display text-base text-white">Wild</strong>
              Substitutes for every symbol except the Diamond. Can't appear on reel 1.
            </p>
          </div>
          <div className="flex gap-4 rounded-2xl border border-neon-cyan/40 bg-neon-cyan/10 p-4">
            <img src={images[config.scatter.symbol]} alt="Diamond" className="h-16 w-16 shrink-0 rounded-xl bg-white/90 p-1" />
            <p className="text-sm text-haze">
              <strong className="block font-display text-base text-white">Diamond scatter</strong>
              Pays anywhere on the reels:{' '}
              {Object.entries(config.scatter.pays)
                .map(([n, m]) => `${n} pays ${formatCoins(m * bet)}`)
                .join(', ')}
              . 3, 4 or 5 Diamonds award{' '}
              {Object.values(config.freeSpins.awards).join(', ')} free spins, where every win is multiplied by{' '}
              {config.freeSpins.winMultiplier}.
            </p>
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-gold-300">{config.paylines.length} paylines</h3>
          <p className="mb-4 text-sm text-haze">
            Every spin plays all {config.paylines.length} lines at once. A line wins when 3 or more of the same symbol sit on
            that line&apos;s path, starting from the leftmost reel. Lines 1–3 are straight rows; lines 4–10 bend (V, zig-zag
            and step shapes), giving you more chances to win on every spin. On a win, the paying symbols stay lit and
            the line is drawn through them.
          </p>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-5">
            {config.paylines.map((line, i) => (
              <PaylineDiagram key={i} line={line} index={i} />
            ))}
          </div>
        </section>

        <p className="text-xs text-haze/80">
          Every result is decided by the server using a cryptographically secure random number generator before the
          reels stop. Coins are virtual and have no cash value.
        </p>
      </div>
    </dialog>
  )
}
