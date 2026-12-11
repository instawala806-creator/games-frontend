import { useEffect, useState } from 'react'
import { LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import { api } from '../../lib/api'
import { Card, Pill } from './ui'
import { btn, when } from './style'
import { cn } from '../../design/ui/cn'

// The house rules, as an operator can change them.
//
// Only the figures that are safe to turn by hand are offered here. The
// pieces that define a game's fairness — reel strips, the crash seed chain
// and its salt — are not editable from a web page at all: changing those
// would invalidate results players can already verify.
//
// Everything typed here is checked against the game's own schema on the
// server before it is saved, and any accepted change bumps the version that
// is stamped on every round played afterwards.

// Only the figures that are safe to turn by hand, named as they actually
// are in each game's rules. A "list" field is a set of stake buttons.
const EDITABLE = {
  slot: [{ key: 'bets', label: 'Stake options', hint: 'coins, comma separated', kind: 'list' }],
  roulette: [
    { key: 'minChip', label: 'Smallest chip', hint: 'coins' },
    { key: 'minTotalBet', label: 'Minimum per spin', hint: 'coins' },
    { key: 'maxTotalBet', label: 'Maximum per spin', hint: 'coins' },
    { key: 'maxPositions', label: 'Most spots in one spin', hint: 'count' },
    { key: 'chips', label: 'Chip values', hint: 'coins, comma separated', kind: 'list' },
  ],
  blackjack: [
    { key: 'minBet', label: 'Minimum bet', hint: 'coins' },
    { key: 'maxBet', label: 'Maximum bet', hint: 'coins' },
    { key: 'betStep', label: 'Bet step', hint: 'coins' },
    { key: 'chips', label: 'Chip values', hint: 'coins, comma separated', kind: 'list' },
  ],
  crash: [
    { key: 'minBet', label: 'Minimum bet', hint: 'coins' },
    { key: 'maxBet', label: 'Maximum bet', hint: 'coins' },
    { key: 'maxProfit', label: 'Most one bet can win', hint: 'coins' },
    { key: 'maxUserRoundStake', label: 'Per player, per round', hint: 'coins' },
    { key: 'maxRoundStake', label: 'Whole table, per round', hint: 'coins' },
    { key: 'betSeconds', label: 'Betting window', hint: 'seconds' },
    { key: 'resultSeconds', label: 'Pause after a bust', hint: 'seconds' },
  ],
}

/** A rule as it is typed, and back again. Lists travel as "10, 50, 100". */
const show = (f, v) => (f.kind === 'list' ? (Array.isArray(v) ? v.join(', ') : '') : String(v ?? ''))
const parse = (f, raw) =>
  f.kind === 'list'
    ? raw.split(',').map((p) => Number(p.trim())).filter((x) => Number.isFinite(x))
    : Number(raw)

const STATUSES = ['available', 'maintenance', 'coming-soon']

function GameCard({ game, onSaved }) {
  const fields = EDITABLE[game.type] ?? []
  const initial = Object.fromEntries(fields.map((f) => [f.key, show(f, game.settings[f.key])]))
  const [draft, setDraft] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [saved, setSaved] = useState(false)

  const dirty = fields.some((f) => draft[f.key] !== initial[f.key])

  const save = async (body, message) => {
    setBusy(true)
    setError(null)
    setFieldErrors({})
    setSaved(false)
    try {
      const { game: updated } = await api(`/admin/games/${game.gameId}`, { method: 'PATCH', body })
      onSaved(updated)
      setSaved(message)
    } catch (err) {
      setError(err.message)
      setFieldErrors(err.fields ?? {})
    } finally {
      setBusy(false)
    }
  }

  const saveRules = () => {
    const settings = {}
    for (const f of fields) {
      const raw = draft[f.key].trim()
      if (raw === '' || raw === initial[f.key]) continue
      settings[f.key] = parse(f, raw)
    }
    if (!Object.keys(settings).length) return
    save({ settings }, 'Rules saved.')
  }

  return (
    <Card
      title={game.name}
      action={
        <span className="flex items-center gap-2">
          <Pill kind={game.status}>{game.status}</Pill>
          <span className="text-[11px] tabular-nums text-haze">v{game.version}</span>
        </span>
      }
    >
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => save({ enabled: !game.enabled }, game.enabled ? 'Taken off the floor.' : 'Back on the floor.')}
            className={cn(btn.base, game.enabled ? btn.danger : btn.primary)}
          >
            {game.enabled ? 'Take off the floor' : 'Put on the floor'}
          </button>
          <select
            value={game.status}
            disabled={busy}
            aria-label={`${game.name} status`}
            onChange={(e) => save({ status: e.target.value }, 'Status saved.')}
            className="h-9 rounded-lg border border-white/12 bg-ink-950/50 px-2.5 text-xs font-bold text-mist outline-none focus:border-gold-300/50"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s} className="bg-ink-950">
                {s}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-haze">changed {when(game.updatedAt)}</span>
        </div>

        {fields.length > 0 && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-haze">
                    {f.label} <span className="font-normal normal-case tracking-normal text-haze/70">({f.hint})</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={draft[f.key]}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [f.key]: e.target.value.replace(f.kind === 'list' ? /[^\d,\s]/g : /[^\d]/g, '') }))
                    }
                    className={cn(
                      'h-9 rounded-lg border bg-ink-950/50 px-3 text-sm tabular-nums text-mist outline-none focus:border-gold-300/50',
                      fieldErrors[f.key] ? 'border-ruby' : 'border-white/12',
                    )}
                  />
                  {fieldErrors[f.key] && <span className="text-[11px] text-ruby">{fieldErrors[f.key]}</span>}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled={busy || !dirty} onClick={saveRules} className={cn(btn.base, btn.primary)}>
                {busy ? <LoaderCircle size={15} className="animate-spin" /> : 'Save rules'}
              </button>
              {dirty && (
                <button type="button" onClick={() => setDraft(initial)} className={cn(btn.base, btn.quiet)}>
                  <RotateCcw size={14} /> Undo
                </button>
              )}
              {dirty && <span className="text-[11px] text-gold-200">Saving bumps the version to v{game.version + 1}.</span>}
            </div>
          </div>
        )}

        {error && (
          <p className="flex items-start gap-2 rounded-lg border border-ruby/40 bg-ruby/10 px-3 py-2 text-sm">
            <TriangleAlert size={15} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        {saved && <p className="rounded-lg border border-jade/40 bg-jade/10 px-3 py-2 text-sm text-jade">{saved}</p>}
      </div>
    </Card>
  )
}

export default function GamesPage() {
  const [games, setGames] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    api('/admin/games')
      .then((d) => alive && setGames(d.games))
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [])

  const onSaved = (updated) =>
    setGames((list) => list.map((g) => (g.gameId === updated.gameId ? { ...g, ...updated, updatedAt: new Date().toISOString() } : g)))

  if (error) return <p className="rounded-xl border border-ruby/40 bg-ruby/10 p-4 text-sm">{error}</p>
  if (!games) return <LoaderCircle className="mx-auto mt-16 animate-spin text-haze" />

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-lg font-semibold text-gold-100">Games</h1>
        <p className="max-w-2xl text-xs leading-relaxed text-haze">
          Table limits and timings can be changed here. What decides a result — the reel strips, and the crash
          game&apos;s committed seed chain — is deliberately not editable from this page: players can verify those,
          and changing them would break that promise.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        {games.map((g) => (
          <GameCard key={g.gameId} game={g} onSaved={onSaved} />
        ))}
      </div>
    </div>
  )
}
