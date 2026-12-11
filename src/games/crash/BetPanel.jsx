import { Check, LoaderCircle, Minus, Plus, Repeat, Square, Zap } from 'lucide-react'
import { formatMultiplier, parseMultiplier, payoutFor } from './crashMath'
import { runSummary } from './autoPlay'
import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'

// One bet slot. Two of these sit side by side, exactly as they do on the
// floor: you can ride one up and let the other run on.

const chipClass =
  'h-9 min-w-13 shrink-0 rounded-full border px-3 text-xs font-bold tabular-nums transition-colors ' +
  'border-gold-300/25 bg-ink-950/50 text-gold-100 hover:border-gold-300/60 hover:text-white'

function Stepper({ label, children }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-haze">{label}</span>
      {children}
    </label>
  )
}

export default function BetPanel({
  index,
  config,
  phase,
  bet, // the bet on the table this round, or null
  stake,
  autoCashOut, // hundredths, or null when the switch is off
  run, // the auto-play run on this slot, or null
  liveMultiplier,
  busy,
  disabled,
  disabledReason,
  onStake,
  onAutoCashOut,
  onOpenAuto,
  onStopAuto,
  onBet,
  onCancel,
  onCashOut,
}) {
  const { chips, minBet, maxBet, maxProfit } = config
  const placed = !!bet
  const cashed = !!bet?.cashedAt
  const flying = phase === 'running'

  const clamp = (v) => Math.min(maxBet, Math.max(minBet, Math.round(v) || minBet))
  // A run owns its own stake ladder: changing it mid-run would break the rules the player set.
  const stakeLocked = placed || busy || !!run

  const cashValue = flying && placed && !cashed ? payoutFor(bet.stake, liveMultiplier, maxProfit) : 0

  let action
  if (cashed) {
    action = {
      label: `Cashed out ${formatMultiplier(bet.cashedAt)}×`,
      sub: `+${formatCoins(bet.payout)}`,
      tone: 'done',
      onClick: null,
    }
  } else if (flying && placed) {
    action = { label: 'Cash out', sub: formatCoins(cashValue), tone: 'cash', onClick: onCashOut }
  } else if (phase === 'betting' && placed) {
    action = { label: 'Cancel', sub: `${formatCoins(bet.stake)} on the table`, tone: 'cancel', onClick: onCancel }
  } else if (phase === 'betting') {
    action = { label: 'Bet', sub: formatCoins(stake), tone: 'bet', onClick: onBet }
  } else {
    action = { label: 'Waiting for the next round', sub: null, tone: 'idle', onClick: null }
  }

  const tones = {
    bet: 'bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400)_55%,var(--color-gold-600))] text-ink-950 shadow-glow-gold enabled:hover:brightness-110',
    cash: 'bg-[linear-gradient(180deg,#6fd0a0,#1c7f5d_60%,#0f4a38)] text-ink-950 shadow-[0_0_28px_-6px_rgb(82_176_126/0.8)] enabled:hover:brightness-110',
    cancel: 'border border-ruby/60 bg-ruby/15 text-mist enabled:hover:bg-ruby/25',
    done: 'border border-jade/40 bg-jade/12 text-jade',
    idle: 'border border-white/10 bg-ink-950/40 text-haze',
  }

  return (
    <section
      aria-label={`Bet ${index + 1}`}
      className={cn(
        'glass gold-frame flex flex-col gap-3 rounded-2xl p-3 transition-shadow sm:p-4',
        flying && placed && !cashed && 'shadow-[0_0_0_1px_rgb(82_176_126/0.45),0_0_34px_-10px_rgb(82_176_126/0.7)]',
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-gold-200">Bet {index + 1}</span>
        {run ? (
          <button
            type="button"
            onClick={onStopAuto}
            className="flex items-center gap-1.5 rounded-full border border-ruby/55 bg-ruby/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-mist transition-colors hover:bg-ruby/25"
          >
            <Square size={11} /> Stop auto
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuto}
            className="flex items-center gap-1.5 rounded-full border border-white/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-haze transition-colors hover:border-gold-300/50 hover:text-gold-100"
          >
            <Repeat size={12} /> Auto play
          </button>
        )}
      </div>

      {run && (
        <p className="-mt-1 flex items-center justify-between rounded-lg border border-jade/30 bg-jade/8 px-2.5 py-1.5 text-[11px] font-bold text-jade">
          <span className="uppercase tracking-[0.14em]">Auto · {formatCoins(run.stake)}</span>
          <span className="tabular-nums">{runSummary(run)}</span>
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <Stepper label="Stake">
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-ink-950/45 p-1">
            <button
              type="button"
              aria-label="Lower the stake"
              disabled={stakeLocked}
              onClick={() => onStake(clamp(stake / 2))}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gold-200 hover:bg-white/10 disabled:opacity-40"
            >
              <Minus size={15} />
            </button>
            <input
              type="text"
              inputMode="numeric"
              value={formatCoins(stake)}
              disabled={stakeLocked}
              aria-label={`Bet ${index + 1} stake in coins`}
              onChange={(e) => onStake(clamp(Number(e.target.value.replace(/\D/g, '')) || 0))}
              className="w-full min-w-0 bg-transparent text-center font-display text-lg font-bold tabular-nums text-mist outline-none disabled:text-haze"
            />
            <button
              type="button"
              aria-label="Raise the stake"
              disabled={stakeLocked}
              onClick={() => onStake(clamp(stake * 2))}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gold-200 hover:bg-white/10 disabled:opacity-40"
            >
              <Plus size={15} />
            </button>
          </div>
        </Stepper>

        <Stepper label="Auto cash-out">
          <div
            className={cn(
              'flex items-center gap-1 rounded-xl border p-1 transition-colors',
              autoCashOut ? 'border-jade/40 bg-jade/8' : 'border-white/10 bg-ink-950/45',
            )}
          >
            <button
              type="button"
              aria-pressed={!!autoCashOut}
              aria-label="Use auto cash-out"
              disabled={stakeLocked}
              onClick={() => onAutoCashOut(autoCashOut ? null : 200)}
              className={cn(
                'grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors disabled:opacity-40',
                autoCashOut ? 'bg-jade/20 text-jade' : 'text-haze hover:bg-white/10',
              )}
            >
              {autoCashOut ? <Check size={15} /> : <Zap size={15} />}
            </button>
            <input
              type="text"
              inputMode="decimal"
              disabled={!autoCashOut || stakeLocked}
              value={autoCashOut ? formatMultiplier(autoCashOut) : '—'}
              aria-label={`Bet ${index + 1} auto cash-out multiplier`}
              onChange={(e) => onAutoCashOut(parseMultiplier(e.target.value) ?? config.autoCashOut.min)}
              className="w-full min-w-0 bg-transparent text-center font-display text-lg font-bold tabular-nums text-mist outline-none disabled:text-haze/50"
            />
            <span className="w-8 shrink-0 text-center text-sm font-bold text-haze">×</span>
          </div>
        </Stepper>
      </div>

      {autoCashOut != null && (
        <div className="-mt-1 flex gap-1.5 overflow-x-auto pb-0.5">
          {[150, 200, 300, 500, 1000].map((m) => (
            <button
              key={m}
              type="button"
              disabled={stakeLocked}
              onClick={() => onAutoCashOut(m)}
              aria-pressed={autoCashOut === m}
              className={cn(
                'h-7 shrink-0 rounded-full border px-2.5 text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40',
                autoCashOut === m ? 'border-jade/60 bg-jade/15 text-jade' : 'border-white/12 text-haze hover:text-mist',
              )}
            >
              {formatMultiplier(m)}×
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {chips.map((c) => (
          <button key={c} type="button" disabled={stakeLocked} onClick={() => onStake(clamp(c))} className={cn(chipClass, stakeLocked && 'opacity-40')}>
            {formatCoins(c)}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={action.onClick ?? undefined}
        disabled={!action.onClick || busy || (disabled && !placed)}
        aria-label={`${action.label}${action.sub ? ` ${action.sub}` : ''}`}
        className={cn(
          'mt-auto grid h-16 place-items-center rounded-2xl font-display text-base font-black uppercase tracking-[0.12em]',
          'transition-[filter,transform] enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-70',
          tones[action.tone],
        )}
      >
        {busy ? (
          <LoaderCircle size={22} className="animate-spin" />
        ) : (
          <span className="leading-tight">
            {action.label}
            {action.sub && <span className="mt-0.5 block text-sm font-bold tabular-nums tracking-normal opacity-90">{action.sub}</span>}
          </span>
        )}
      </button>

      {disabled && !placed && disabledReason && <p className="-mt-1 text-center text-[11px] font-semibold text-haze">{disabledReason}</p>}
      {autoCashOut != null && !placed && (
        <p className="-mt-1 text-center text-[11px] font-semibold text-haze">
          Leaves by itself at {formatMultiplier(autoCashOut)}× for {formatCoins(payoutFor(stake, autoCashOut, maxProfit))}
        </p>
      )}
      {autoCashOut == null && !placed && phase === 'betting' && (
        <p className="-mt-1 text-center text-[11px] font-semibold text-haze">
          {formatCoins(minBet)}–{formatCoins(maxBet)} per bet · pays stake × multiplier
        </p>
      )}
      {bet?.autoCashOut && !cashed && (
        <p className="-mt-1 text-center text-[11px] font-semibold text-jade">Auto at {formatMultiplier(bet.autoCashOut)}×</p>
      )}
      <span className="sr-only" aria-live="polite">
        {cashed ? `Bet ${index + 1} cashed out at ${formatMultiplier(bet.cashedAt)} times for ${bet.payout} coins` : ''}
      </span>
    </section>
  )
}
