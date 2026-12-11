import { useEffect, useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, ShieldCheck } from 'lucide-react'
import Sheet from '../../design/ui/Sheet'
import { api, formatCoins } from '../../lib/api'
import { formatMultiplier } from './crashMath'
import { auditRounds } from './fair'
import { cn } from '../../design/ui/cn'

// Checks the house's work in the player's own browser. Nothing here asks the
// server whether a round was fair — it recomputes every result from the seed
// and says so plainly when something does not line up.

function Mono({ children, className }) {
  return <code className={cn('break-all font-mono text-[11px] leading-relaxed text-haze', className)}>{children}</code>
}

export default function FairnessDialog({ open, onClose, config, commitment }) {
  // Rounds are re-checked every time the sheet opens; the previous result
  // stays on screen meanwhile rather than flashing an empty table.
  const [state, setState] = useState({ audit: null, error: null })

  useEffect(() => {
    if (!open) return undefined
    let alive = true
    api('/games/crash/rounds?limit=25')
      .then(async ({ rounds }) => {
        const audit = await auditRounds(rounds, config.salt, config.houseEdge)
        if (alive) setState({ audit, error: null })
      })
      .catch((err) => alive && setState({ audit: null, error: err.message }))
    return () => {
      alive = false
    }
  }, [open, config.salt, config.houseEdge])

  const { audit } = state
  const loading = !audit && !state.error
  return (
    <Sheet open={open} onClose={onClose} title="Provably fair" wide>
      <div className="space-y-6 text-sm">
        <p className="text-haze">
          Every round&apos;s result exists before anyone can bet on it, and you can check that for yourself. The
          house committed to a chain of secrets before the first round and publishes each one as its round ends.
          Changing a result afterwards would mean breaking SHA-256.
        </p>

        <section className="space-y-2">
          <h3 className="font-display text-base font-semibold text-gold-100">How a round is decided</h3>
          <ol className="space-y-1.5 text-haze">
            <li>
              <strong className="text-mist">1.</strong> The server rolls one secret and hashes it back down thousands of
              times, so seed[n] = SHA-256(seed[n+1]).
            </li>
            <li>
              <strong className="text-mist">2.</strong> SHA-256 of the first seed is published below. That one line locks
              in every round that follows.
            </li>
            <li>
              <strong className="text-mist">3.</strong> A round&apos;s crash point is HMAC-SHA256(salt, seed). The first 13
              hex digits give a number u between 0 and 1, and the point is{' '}
              <span className="text-mist">⌊100 × (1 − {config.houseEdge}) ÷ (1 − u)⌋ ÷ 100</span>, never under 1.00×.
            </li>
            <li>
              <strong className="text-mist">4.</strong> When the round ends, its seed is published. Hash it: you get the
              seed from the round before.
            </li>
          </ol>
          <p className="text-haze">
            The same {Math.round((1 - config.houseEdge) * 1000) / 10}% comes back at every cash-out target, because the
            chance of reaching x× is exactly {(1 - config.houseEdge).toFixed(2)} ÷ x. No target is cleverer than another.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-white/10 bg-ink-950/40 p-4">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.24em] text-gold-200">Published commitment</h3>
          <Mono>{commitment ?? '—'}</Mono>
          <h3 className="pt-2 text-[11px] font-extrabold uppercase tracking-[0.24em] text-gold-200">Salt</h3>
          <Mono>{config.salt}</Mono>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-base font-semibold text-gold-100">Checked in your browser</h3>
            {loading && <LoaderCircle size={16} className="animate-spin text-haze" />}
            {audit && (
              <span
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.16em]',
                  audit.ok ? 'border-jade/45 bg-jade/12 text-jade' : 'border-ruby/50 bg-ruby/15 text-ruby',
                )}
              >
                {audit.ok ? <CircleCheck size={13} /> : <CircleAlert size={13} />}
                {audit.ok ? `${audit.rounds.length} rounds verified` : 'Mismatch found'}
              </span>
            )}
          </div>

          {state.error && <p className="text-ruby">Could not load the rounds: {state.error}</p>}
          {audit?.rounds.length === 0 && <p className="text-haze">No rounds have finished yet. Come back after a few.</p>}

          {audit?.rounds.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-[34rem] text-left text-xs">
                <thead className="bg-ink-950/50 text-[10px] uppercase tracking-[0.18em] text-haze">
                  <tr>
                    <th className="px-3 py-2 font-bold">Round</th>
                    <th className="px-3 py-2 font-bold">Crashed</th>
                    <th className="px-3 py-2 font-bold">Recomputed</th>
                    <th className="px-3 py-2 font-bold">Chain</th>
                    <th className="px-3 py-2 font-bold">Players</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {audit.rounds.map((r) => (
                    <tr key={r.roundNo} className="tabular-nums">
                      <td className="px-3 py-2 font-semibold text-mist">#{r.roundNo}</td>
                      <td className="px-3 py-2 font-bold text-gold-200">{formatMultiplier(r.crashPoint)}×</td>
                      <td className={cn('px-3 py-2 font-bold', r.crashMatches ? 'text-jade' : 'text-ruby')}>
                        {formatMultiplier(r.derived)}× {r.crashMatches ? '✓' : '✗'}
                      </td>
                      <td className={cn('px-3 py-2 font-semibold', r.chainMatches === false ? 'text-ruby' : 'text-haze')}>
                        {r.chainMatches === true ? 'linked ✓' : r.chainMatches === false ? 'broken ✗' : '—'}
                      </td>
                      <td className="px-3 py-2 text-haze">
                        {r.players} · {formatCoins(r.staked)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="flex items-start gap-2 text-[11px] text-haze">
            <ShieldCheck size={14} className="mt-0.5 shrink-0 text-jade" />
            Recomputed above with your browser&apos;s own SHA-256, from the seeds the server published. The newest round
            has nothing after it to link to yet, so its chain column stays blank until the next one lands.
          </p>
        </section>
      </div>
    </Sheet>
  )
}
