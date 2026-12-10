import { colorOf } from './rules'
import { cn } from '../../design/ui/cn'

const BG = { red: 'bg-[#b3303e]', black: 'bg-[#1b2b24]', green: 'bg-[#1e7a4f]' }

export function NumberPill({ n, size = 'md', className }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-lg border border-white/30 font-bold tabular-nums text-white',
        size === 'lg' ? 'h-10 w-10 text-base' : size === 'sm' ? 'h-7 w-7 text-xs' : 'h-8 w-8 text-sm',
        BG[colorOf(n)],
        className,
      )}
    >
      {n}
    </span>
  )
}

/** Horizontal strip of the latest results, newest first. */
export function ResultsStrip({ recent, limit = 14, className }) {
  if (!recent.length) return <p className={cn('text-sm text-haze', className)}>No spins yet. Your results will appear here.</p>
  return (
    <ol className={cn('flex gap-1.5 overflow-hidden', className)} aria-label="Last results, newest first">
      {recent.slice(0, limit).map((n, i) => (
        <li key={`${recent.length - i}`} className={cn(i === 0 && 'ring-2 ring-gold-300 rounded-lg')}>
          <NumberPill n={n} size={i === 0 ? 'md' : 'sm'} />
        </li>
      ))}
    </ol>
  )
}

function Bar({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1
  return (
    <div className="flex h-7 overflow-hidden rounded-lg text-[11px] font-bold text-white">
      {parts.map((p) =>
        p.value ? (
          <span key={p.label} className={cn('grid place-items-center', p.className)} style={{ width: `${(p.value / total) * 100}%` }} title={`${p.label}: ${p.value}`}>
            {Math.round((p.value / total) * 100)}%
          </span>
        ) : null,
      )}
    </div>
  )
}

/** Hot/cold numbers and splits over the player's last results. */
export default function RouletteStats({ recent, className }) {
  const sample = recent.slice(0, 100)
  const counts = Array.from({ length: 37 }, (_, n) => ({ n, c: 0 }))
  sample.forEach((n) => counts[n].c++)
  const sorted = [...counts].sort((a, b) => b.c - a.c || a.n - b.n)
  const hot = sorted.slice(0, 5).filter((x) => x.c > 0)
  const cold = [...counts].sort((a, b) => a.c - b.c || a.n - b.n).slice(0, 5)
  const nonZero = sample.filter((n) => n !== 0)
  const red = nonZero.filter((n) => colorOf(n) === 'red').length
  const zero = sample.length - nonZero.length
  const odd = nonZero.filter((n) => n % 2).length
  const low = nonZero.filter((n) => n <= 18).length
  const doz = [1, 2, 3].map((d) => nonZero.filter((n) => Math.ceil(n / 12) === d).length)

  return (
    <section className={cn('glass rounded-3xl p-5', className)} aria-labelledby="rl-stats">
      <div className="flex items-baseline justify-between">
        <h2 id="rl-stats" className="font-display text-lg font-semibold text-gold-100">
          Statistics
        </h2>
        <span className="text-xs text-haze">last {sample.length} spins</span>
      </div>
      {sample.length < 5 ? (
        <p className="mt-3 text-sm text-haze">Stats appear after a few spins.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="w-12 text-xs font-bold uppercase tracking-wider text-ruby">Hot</span>
            <div className="flex flex-1 justify-end gap-1.5">
              {hot.map(({ n, c }) => (
                <span key={n} className="flex flex-col items-center">
                  <NumberPill n={n} size="sm" />
                  <span className="text-[10px] text-haze">{c}×</span>
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="w-12 text-xs font-bold uppercase tracking-wider text-teal">Cold</span>
            <div className="flex flex-1 justify-end gap-1.5">
              {cold.map(({ n, c }) => (
                <span key={n} className="flex flex-col items-center">
                  <NumberPill n={n} size="sm" />
                  <span className="text-[10px] text-haze">{c}×</span>
                </span>
              ))}
            </div>
          </div>
          <Bar
            parts={[
              { label: 'Red', value: red, className: 'bg-[#b3303e]' },
              { label: 'Zero', value: zero, className: 'bg-[#1e7a4f]' },
              { label: 'Black', value: nonZero.length - red, className: 'bg-[#1b2b24]' },
            ]}
          />
          <Bar
            parts={[
              { label: 'Odd', value: odd, className: 'bg-walnut-500' },
              { label: 'Even', value: nonZero.length - odd, className: 'bg-walnut-700' },
            ]}
          />
          <Bar
            parts={[
              { label: '1–18', value: low, className: 'bg-ink-700' },
              { label: '19–36', value: nonZero.length - low, className: 'bg-walnut-700' },
            ]}
          />
          <Bar
            parts={doz.map((v, i) => ({ label: `Dozen ${i + 1}`, value: v, className: ['bg-ink-700', 'bg-walnut-700', 'bg-walnut-500'][i] }))}
          />
          <p className="text-[11px] text-haze">Every spin is independent: past results never change the odds.</p>
        </div>
      )}
    </section>
  )
}
