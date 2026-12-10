import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Radio } from 'lucide-react'
import { useRealtime } from './realtimeContext'
import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
function ago(iso, now) {
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  if (s > -45) return 'just now'
  if (s > -3600) return rtf.format(Math.round(s / 60), 'minute')
  return rtf.format(Math.round(s / 3600), 'hour')
}

export function OnlineBadge({ className }) {
  const { online, connected, available } = useRealtime()
  if (!available) return null
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold text-white/85', className)} title={connected ? 'Live' : 'Reconnecting…'}>
      <span className={cn('h-2 w-2 rounded-full', connected ? 'bg-neon-lime shadow-[0_0_8px_var(--color-neon-lime)]' : 'bg-white/40')} />
      {connected && online != null ? `${formatCoins(online)} online` : 'Connecting…'}
    </span>
  )
}

export default function LiveWinsPanel({ limit = 8, className }) {
  const { wins, available } = useRealtime()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])
  // No live feed on serverless hosting: show nothing rather than an empty promise.
  if (!available) return null

  return (
    <section className={cn('glass rounded-3xl p-5', className)} aria-labelledby="live-wins-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="live-wins-title" className="flex items-center gap-2 font-display text-lg font-semibold text-gold-100">
          <Radio size={18} className="text-neon-pink" /> Live wins
        </h2>
        <OnlineBadge />
      </div>
      {wins.length === 0 ? (
        <p className="mt-4 text-sm text-haze">Big wins from every player show up here the moment they land.</p>
      ) : (
        <ul className="mt-3 space-y-2" aria-live="polite">
          <AnimatePresence initial={false}>
            {wins.slice(0, limit).map((w) => (
              <motion.li
                key={w.id}
                layout
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{w.player}</p>
                  <p className="truncate text-xs text-haze">
                    {w.gameName} · {ago(w.at, now)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-sm font-bold tabular-nums text-gold-200">+{formatCoins(w.win)}</p>
                  <p className="text-xs font-semibold text-neon-cyan">{w.multiplier}×</p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  )
}
