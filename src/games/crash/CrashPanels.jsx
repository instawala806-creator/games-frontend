import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChartColumn, LoaderCircle, ShieldCheck } from 'lucide-react'
import { bandOf, formatMultiplier, payoutFor } from './crashMath'
import { api, formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'

const BAND = {
  low: 'border-haze/25 bg-ink-950/50 text-haze',
  mid: 'border-gold-300/35 bg-gold-400/12 text-gold-200',
  high: 'border-jade/45 bg-jade/15 text-jade',
}

/** The last rounds, newest first. Colour follows how far each one climbed. */
export function CrashHistory({ history, stats, onOpenFairness, className }) {
  const [statsOpen, setStatsOpen] = useState(false)
  return (
    <div className={cn('relative flex items-center gap-2', className)}>
      <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5" aria-label="Recent rounds">
        <AnimatePresence initial={false}>
          {history.map((h) => (
            <motion.span
              key={h.roundNo}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
              title={`Round ${h.roundNo}`}
              className={cn(
                'shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold tabular-nums',
                BAND[bandOf(h.crashPoint)],
              )}
            >
              {formatMultiplier(h.crashPoint)}×
            </motion.span>
          ))}
        </AnimatePresence>
        {!history.length && <span className="py-1 text-xs font-semibold text-haze">Results appear here after the first round.</span>}
      </div>
      <button
        type="button"
        onClick={() => setStatsOpen((v) => !v)}
        aria-expanded={statsOpen}
        aria-label="Round statistics"
        disabled={!stats?.rounds}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-gold-300/30 text-gold-200 transition-colors hover:bg-gold-400/12 disabled:opacity-40"
      >
        <ChartColumn size={13} />
      </button>
      <button
        type="button"
        onClick={onOpenFairness}
        className="flex shrink-0 items-center gap-1.5 rounded-full border border-jade/35 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-jade transition-colors hover:bg-jade/12"
      >
        <ShieldCheck size={13} /> <span className="hidden sm:inline">Provably fair</span>
        <span className="sm:hidden">Fair</span>
      </button>
      <StatsPopover stats={stats} open={statsOpen} onClose={() => setStatsOpen(false)} />
    </div>
  )
}

/** Everyone on this round: what they staked and where they got off. */
function LiveList({ players, maxProfit }) {
  if (!players.length) return <Empty>Nobody has bet on this round yet.</Empty>
  return (
    <ul className="divide-y divide-white/5">
      {players.map((p, i) => (
        <li key={`${p.name}-${p.slot}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2">
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-mist">{p.name}</span>
          <span className="shrink-0 text-xs font-bold tabular-nums text-haze">{formatCoins(p.stake)}</span>
          {p.cashedAt ? (
            <span className="flex shrink-0 items-center gap-1.5">
              <Mult value={p.cashedAt} />
              <span className="w-16 text-right text-xs font-bold tabular-nums text-jade">
                +{formatCoins(payoutFor(p.stake, p.cashedAt, maxProfit))}
              </span>
            </span>
          ) : (
            <span className="w-[6.75rem] shrink-0 text-right text-[11px] font-semibold uppercase tracking-[0.14em] text-haze/70">Flying</span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** The player's own settled rounds, newest first. */
function MineList({ rows, loading }) {
  if (loading) return <Empty><LoaderCircle size={16} className="mx-auto animate-spin" /></Empty>
  if (!rows.length) return <Empty>Your rounds will appear here once you have played one.</Empty>
  return (
    <ul className="divide-y divide-white/5">
      {rows.map((r, i) => (
        <li key={`${r.roundNo}-${r.slot}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2">
          <span className="w-14 shrink-0 text-[11px] font-semibold tabular-nums text-haze/70">#{r.roundNo}</span>
          <span className="shrink-0 text-xs font-bold tabular-nums text-haze">{formatCoins(r.stake)}</span>
          <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
            {r.cashedAt ? <Mult value={r.cashedAt} /> : <Mult value={r.crashPoint} lost />}
            <span className={cn('w-16 text-right text-xs font-bold tabular-nums', r.payout > r.stake ? 'text-jade' : 'text-haze')}>
              {r.payout > 0 ? `+${formatCoins(r.payout)}` : `−${formatCoins(r.stake)}`}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** The room's biggest recent payouts. */
function TopList({ rows, loading }) {
  if (loading) return <Empty><LoaderCircle size={16} className="mx-auto animate-spin" /></Empty>
  if (!rows.length) return <Empty>No wins recorded yet.</Empty>
  return (
    <ul className="divide-y divide-white/5">
      {rows.map((r, i) => (
        <li key={`${r.roundNo}-${r.name}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2">
          <span className="w-4 shrink-0 text-[11px] font-black tabular-nums text-gold-300/70">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-mist">{r.name}</span>
          <Mult value={r.cashedAt} />
          <span className="w-16 shrink-0 text-right text-xs font-bold tabular-nums text-gold-100">+{formatCoins(r.payout)}</span>
        </li>
      ))}
    </ul>
  )
}

function Empty({ children }) {
  return <p className="px-4 py-6 text-center text-sm text-haze">{children}</p>
}

function Mult({ value, lost }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
        lost ? 'border-ruby/35 bg-ruby/10 text-ruby/90' : 'border-jade/40 bg-jade/12 text-jade',
      )}
    >
      {formatMultiplier(value)}×
    </span>
  )
}

const TABS = [
  { id: 'live', label: 'On board' },
  { id: 'mine', label: 'My bets' },
  { id: 'top', label: 'Top wins' },
]

/**
 * The room, in three views: who is on this round, what this player has done
 * before, and the best the table has paid lately. The last two are read from
 * the server's own records rather than anything the page kept in memory.
 */
export function RoomPanel({ players, totals, maxProfit, signedIn, reloadKey, className }) {
  const [tab, setTab] = useState('live')
  // Loading starts true and is only ever turned off by a finished request;
  // a refetch leaves the list it already has on screen instead of blinking.
  const [mine, setMine] = useState({ rows: [], loading: true })
  const [top, setTop] = useState({ rows: [], loading: true })

  // Each tab fetches when it is opened, and again after a round settles so
  // the player's own list is never a round behind what they just saw.
  useEffect(() => {
    if (tab !== 'mine' || !signedIn) return undefined
    let alive = true
    api('/games/crash/mine?limit=30')
      .then(({ bets }) => alive && setMine({ rows: bets, loading: false }))
      .catch(() => alive && setMine((m) => ({ ...m, loading: false })))
    return () => {
      alive = false
    }
  }, [tab, signedIn, reloadKey])

  useEffect(() => {
    if (tab !== 'top') return undefined
    let alive = true
    api('/games/crash/top?limit=20')
      .then(({ wins }) => alive && setTop({ rows: wins, loading: false }))
      .catch(() => alive && setTop((t) => ({ ...t, loading: false })))
    return () => {
      alive = false
    }
  }, [tab, reloadKey])

  return (
    <section className={cn('glass gold-frame flex min-h-0 flex-col rounded-2xl', className)} aria-label="The room">
      <header className="flex items-center justify-between gap-2 border-b border-white/8 px-2 py-2">
        <div className="flex gap-1" role="tablist" aria-label="Room views">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'rounded-full px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors',
                tab === t.id ? 'bg-gold-400/15 text-gold-100' : 'text-haze hover:text-mist',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab === 'live' && (
          <span className="shrink-0 pr-2 text-xs font-bold tabular-nums text-haze" title="Bets on this round and what they add up to">
            {totals.bets} · {formatCoins(totals.staked)}
          </span>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'live' && <LiveList players={players} maxProfit={maxProfit} />}
        {tab === 'mine' &&
          (signedIn ? <MineList rows={mine.rows} loading={mine.loading} /> : <Empty>Sign in to see your own rounds.</Empty>)}
        {tab === 'top' && <TopList rows={top.rows} loading={top.loading} />}
      </div>
    </section>
  )
}

/**
 * How the last rounds fell. Shown because players look for it; labelled
 * because the honest reading of it is that it predicts nothing.
 */
export function StatsPopover({ stats, open, onClose }) {
  // Escape closes it, the way every other layer on the page does.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || !stats?.rounds) return null
  const { bands, rounds, average, best } = stats
  const rows = [
    { label: 'Under 2×', n: bands.low, tone: 'bg-ruby/70' },
    { label: '2× to 10×', n: bands.mid, tone: 'bg-gold-400/80' },
    { label: '10× and up', n: bands.high, tone: 'bg-jade/80' },
  ]
  return (
    <>
      <button type="button" aria-label="Close statistics" onClick={onClose} className="fixed inset-0 z-40 cursor-default" />
      <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-gold-300/25 bg-[linear-gradient(165deg,#184032,#0a1d16_75%)] p-4 shadow-[0_24px_60px_-20px_rgb(4_14_10/0.9)]">
        <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-gold-100">Last {rounds} rounds</h3>
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-[11px] font-semibold text-haze">{r.label}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-950/70">
                <span className={cn('block h-full rounded-full', r.tone)} style={{ width: `${(r.n / rounds) * 100}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-[11px] font-bold tabular-nums text-mist">{r.n}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 flex justify-between border-t border-white/8 pt-3 text-[11px]">
          <div>
            <dt className="font-semibold text-haze">Average</dt>
            <dd className="font-display text-sm font-bold tabular-nums text-gold-100">{formatMultiplier(average)}×</dd>
          </div>
          <div className="text-right">
            <dt className="font-semibold text-haze">Best</dt>
            <dd className="font-display text-sm font-bold tabular-nums text-jade">{formatMultiplier(best.crashPoint)}×</dd>
          </div>
        </dl>
        <p className="mt-3 text-[11px] leading-relaxed text-haze/80">
          Each round is drawn on its own. A run of low results makes a high one no more likely.
        </p>
      </div>
    </>
  )
}
