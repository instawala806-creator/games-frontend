import { useState } from 'react'
import { CircleAlert, Play } from 'lucide-react'
import Sheet from '../../design/ui/Sheet'
import { formatCoins } from '../../lib/api'
import { DEFAULT_RULES, STAKE_RULES } from './autoPlay'
import { cn } from '../../design/ui/cn'

// Where a player sets an auto run up. Nothing starts until they press the
// button at the bottom, and the summary above it spells out, in coins, what
// the rules they have chosen can cost before the run stops itself.

const ROUND_CHOICES = [5, 10, 25, 50, 100, 0]

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-haze">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-haze/80">{hint}</span>}
    </label>
  )
}

const inputClass =
  'w-full rounded-xl border border-white/10 bg-ink-950/50 px-3 py-2 font-display text-base font-bold tabular-nums ' +
  'text-mist outline-none transition-colors focus:border-gold-300/50'

/** A coin box that can be left empty, which means "no limit of this kind". */
function CoinField({ label, hint, value, onChange, placeholder }) {
  return (
    <Field label={label} hint={hint}>
      <input
        type="text"
        inputMode="numeric"
        value={value == null ? '' : formatCoins(value)}
        placeholder={placeholder}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '')
          onChange(digits ? Number(digits) : null)
        }}
        className={cn(inputClass, 'placeholder:font-sans placeholder:text-xs placeholder:font-semibold placeholder:text-haze/60')}
      />
    </Field>
  )
}

function RuleRow({ label, kind, pct, onKind, onPct }) {
  return (
    <Field label={label}>
      <div className="flex flex-wrap gap-1.5">
        {STAKE_RULES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => onKind(r.id)}
            aria-pressed={kind === r.id}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
              kind === r.id ? 'border-gold-300/70 bg-gold-400/15 text-gold-100' : 'border-white/12 text-haze hover:text-mist',
            )}
          >
            {r.label}
          </button>
        ))}
        {kind === 'grow' && (
          <span className="flex items-center gap-1 rounded-full border border-gold-300/40 bg-ink-950/50 px-2">
            <input
              type="text"
              inputMode="numeric"
              value={pct}
              aria-label={`${label} percentage`}
              onChange={(e) => onPct(Math.min(900, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))}
              className="w-10 bg-transparent text-center text-xs font-bold tabular-nums text-gold-100 outline-none"
            />
            <span className="pr-1 text-xs font-bold text-haze">%</span>
          </span>
        )}
      </div>
    </Field>
  )
}

export default function AutoPlayDialog({ open, onClose, slot, stake, config, saved, onStart }) {
  const [rules, setRules] = useState(saved ?? DEFAULT_RULES)
  const set = (patch) => setRules((r) => ({ ...r, ...patch }))

  // What the chosen rules can cost before anything stops them. With a
  // growth rule this is the sum of the ladder, not the stake on screen.
  const worst = (() => {
    const n = rules.rounds > 0 ? Math.min(rules.rounds, 100) : 100
    let s = stake
    let total = 0
    for (let i = 0; i < n; i++) {
      total += Math.min(config.maxBet, s)
      s = rules.onLoss === 'grow' ? Math.round(s * (1 + rules.onLossPct / 100)) : rules.onLoss === 'reset' ? stake : s
    }
    return total
  })()
  const capped = rules.stopLoss != null ? Math.min(worst, rules.stopLoss + stake) : worst

  return (
    <Sheet open={open} onClose={onClose} title={`Auto play · Bet ${slot + 1}`}>
      <div className="space-y-5 text-sm">
        <p className="text-haze">
          Auto play puts the same bet on, round after round, and follows the rules you set here. It uses the
          slot&apos;s auto cash-out, so set that first if you want it to leave by itself.
        </p>

        <Field label="How many rounds">
          <div className="flex flex-wrap gap-1.5">
            {ROUND_CHOICES.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set({ rounds: n })}
                aria-pressed={rules.rounds === n}
                className={cn(
                  'min-w-14 rounded-full border px-3 py-1.5 text-xs font-bold tabular-nums transition-colors',
                  rules.rounds === n ? 'border-gold-300/70 bg-gold-400/15 text-gold-100' : 'border-white/12 text-haze hover:text-mist',
                )}
              >
                {n === 0 ? 'Until I stop' : n}
              </button>
            ))}
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <RuleRow
            label="After a win"
            kind={rules.onWin}
            pct={rules.onWinPct}
            onKind={(onWin) => set({ onWin })}
            onPct={(onWinPct) => set({ onWinPct })}
          />
          <RuleRow
            label="After a loss"
            kind={rules.onLoss}
            pct={rules.onLossPct}
            onKind={(onLoss) => set({ onLoss })}
            onPct={(onLossPct) => set({ onLossPct })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <CoinField
            label="Stop if ahead by"
            placeholder="No limit"
            value={rules.stopWin}
            onChange={(stopWin) => set({ stopWin })}
          />
          <CoinField
            label="Stop if behind by"
            placeholder="No limit"
            value={rules.stopLoss}
            onChange={(stopLoss) => set({ stopLoss })}
          />
          <CoinField
            label="Stop on a win of"
            placeholder="No limit"
            value={rules.stopSingle}
            onChange={(stopSingle) => set({ stopSingle })}
          />
        </div>

        <div className="rounded-2xl border border-gold-300/20 bg-ink-950/40 p-4">
          <p className="flex items-start gap-2 text-[13px] leading-relaxed text-mist">
            <CircleAlert size={15} className="mt-0.5 shrink-0 text-gold-200" />
            <span>
              Starting at {formatCoins(stake)} a round, these rules can stake about{' '}
              <strong className="text-gold-100">{formatCoins(capped)}</strong> before they stop
              {rules.rounds === 0 && ' (over a hundred rounds — the run itself has no end)'}. Every round is
              independent: a long string of low results changes nothing about the next one.
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onStart(rules)
            onClose()
          }}
          className="grid h-13 w-full place-items-center rounded-2xl bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400)_55%,var(--color-gold-600))] font-display text-base font-black uppercase tracking-[0.12em] text-ink-950 shadow-glow-gold transition-[filter] hover:brightness-110"
        >
          <span className="flex items-center gap-2">
            <Play size={17} /> Start auto play
          </span>
        </button>
      </div>
    </Sheet>
  )
}
