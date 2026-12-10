import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'
import Chip from '../roulette/Chip'
import { MOVES } from './moves'

// Controls shared by the solo game and the live tables.

export function Stat({ label, value, highlight, align }) {
  return (
    <div className={cn('min-w-0', align === 'center' && 'text-center', align === 'right' && 'text-right')}>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-haze sm:text-[11px]">{label}</p>
      <p className={cn('truncate font-display text-lg font-semibold tabular-nums sm:text-xl', highlight ? 'text-gold-200' : 'text-white')}>{value}</p>
    </div>
  )
}

export function SmallButton({ icon: Icon, label, onClick, disabled, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-35',
        active ? 'border-gold-300 bg-gold-300/20 text-gold-100' : 'border-white/20 bg-white/10 text-white hover:bg-white/15',
      )}
    >
      <Icon size={18} />
      {label}
    </button>
  )
}


export function MoveButtons({ round, onMove, disabled, canAfford, large }) {
  return (
    <div className={cn('grid grid-cols-4', large ? 'gap-2' : 'gap-2 lg:gap-3')}>
      {MOVES.map(({ id, label, key, icon: Icon }) => {
        const allowed = round.actions.includes(id)
        const ok = allowed && !disabled && canAfford(id)
        return (
          <button
            key={id}
            type="button"
            onClick={() => onMove(id)}
            disabled={!ok}
            title={`${label} (${key})`}
            className={cn(
              'flex flex-col items-center justify-center rounded-2xl border font-bold uppercase tracking-wide transition-all disabled:opacity-30',
              large ? 'h-14 gap-0.5 text-xs' : 'h-14 min-w-[4.5rem] gap-0.5 text-xs lg:min-w-[5.5rem]',
              id === 'hit' && 'border-emerald-300/60 bg-emerald-500/25 text-emerald-50 enabled:hover:bg-emerald-500/40',
              id === 'stand' && 'border-pink-300/60 bg-pink-500/25 text-pink-50 enabled:hover:bg-pink-500/40',
              (id === 'double' || id === 'split') && 'border-gold-300/60 bg-gold-300/15 text-gold-100 enabled:hover:bg-gold-300/30',
            )}
          >
            <Icon size={18} />
            {label}
          </button>
        )
      })}
    </div>
  )
}

export function ChipRack({ chips, selected, onSelect, size }) {
  return (
    <div className={cn('flex items-center overflow-x-auto px-1 py-2 [scrollbar-width:none]', size < 36 ? 'gap-1.5' : 'gap-2')} role="radiogroup" aria-label="Chip value">
      {chips.map((c, i) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={selected === i}
          aria-label={`${formatCoins(c)} coin chip`}
          onClick={() => onSelect(i)}
          className={cn('rounded-full transition-transform', selected === i ? '-translate-y-1' : 'opacity-80 hover:opacity-100')}
        >
          <Chip value={c} size={size} selected={selected === i} />
        </button>
      ))}
    </div>
  )
}

const RESULT_STYLE = {
  blackjack: ['BJ', 'bg-gold-300 text-ink-950'],
  win: ['W', 'bg-emerald-400 text-ink-950'],
  push: ['P', 'bg-white/80 text-ink-950'],
  lose: ['L', 'bg-pink-500/80 text-white'],
}

export function RecentHands({ recent, className }) {
  const played = recent.length
  const won = recent.filter((r) => r.result === 'win' || r.result === 'blackjack').length
  const net = recent.reduce((t, r) => t + r.net, 0)
  return (
    <section className={cn('glass rounded-3xl p-5', className)} aria-labelledby="bj-recent">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="bj-recent" className="font-display text-lg font-semibold text-gold-100">
          Your hands
        </h2>
        <span className="text-xs text-haze">last {played}</span>
      </div>
      {played === 0 ? (
        <p className="mt-3 text-sm text-haze">Your results appear here after the first hand.</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white/5 p-2">
              <p className="text-haze">Won</p>
              <p className="font-display text-lg font-semibold text-white">
                {won}/{played}
              </p>
            </div>
            <div className="rounded-xl bg-white/5 p-2">
              <p className="text-haze">Net</p>
              <p className={cn('font-display text-lg font-semibold tabular-nums', net >= 0 ? 'text-gold-200' : 'text-pink-200')}>
                {net > 0 ? '+' : ''}
                {formatCoins(net)}
              </p>
            </div>
          </div>
          <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Recent results, newest first">
            {recent.slice(0, 20).map((r) => {
              const [t, c] = RESULT_STYLE[r.result] ?? RESULT_STYLE.lose
              return (
                <li key={r.id} className={cn('grid h-7 min-w-7 place-items-center rounded-lg px-1 text-[11px] font-extrabold', c)} title={`${r.result} ${r.net > 0 ? '+' : ''}${formatCoins(r.net)}`}>
                  {t}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </section>
  )
}
