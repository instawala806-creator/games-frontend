import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'

export default function RecentSpins({ rounds, className }) {
  return (
    <section className={cn('glass rounded-3xl p-5', className)} aria-labelledby="recent-spins-title">
      <h2 id="recent-spins-title" className="font-display text-lg font-semibold text-gold-100">
        Your recent spins
      </h2>
      {rounds.length === 0 ? (
        <p className="mt-3 text-sm text-haze">No spins yet. Good luck!</p>
      ) : (
        <ul className="mt-3 divide-y divide-white/10">
          {rounds.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="text-white/80 tabular-nums">{new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              <span className="text-white/80">
                {r.isFreeSpin ? <span className="font-semibold text-neon-cyan">Free spin</span> : <>Bet {formatCoins(r.stake)}</>}
              </span>
              <span className={cn('min-w-16 text-right font-semibold tabular-nums', r.win > 0 ? 'text-gold-200' : 'text-white/50')}>
                {r.win > 0 ? `+${formatCoins(r.win)}` : '0'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
