import { useEffect, useLayoutEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Coins, Minus, Plus, RotateCcw, Trophy } from 'lucide-react'
import { formatCoins } from '../../lib/api'
import { cn } from './cn'

// What one round did to the player's coins, shown over the game: won, lost
// or pushed, and by how much. It never blocks play — it fades away by
// itself, and a tap clears it early.
//
// result: { id, kind: 'win' | 'lose' | 'push', net, stake, paid, detail, label }
//   id     changes every round, so the same outcome shows again
//   net    coins gained (win) or lost (lose); always positive
//   detail one short line saying why, e.g. "Blackjack" or "Straight up 17"
//   label  replaces the heading, for cases like a free spin that paid nothing

const HOLD = { big: 3000, win: 2100, push: 1600, lose: 1500 }
const FAST = { big: 1500, win: 1100, push: 800, lose: 700 }

export default function RoundResult({ result, onDone, fast = false, className }) {
  const doneRef = useRef(onDone)
  useLayoutEffect(() => {
    doneRef.current = onDone
  })

  const big = result?.kind === 'win' && result.stake > 0 && result.net >= result.stake * 8

  useEffect(() => {
    if (!result) return undefined
    const table = fast ? FAST : HOLD
    const ms = big ? table.big : table[result.kind]
    const t = setTimeout(() => doneRef.current?.(), ms)
    return () => clearTimeout(t)
  }, [result, fast, big])

  return (
    <div className={cn('pointer-events-none fixed inset-0 z-40 flex items-center justify-center px-4 pb-24 md:pb-10', className)}>
      <AnimatePresence mode="wait">
        {result && (
          <motion.div
            key={`${result.id}-scrim`}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 bg-ink-950/55"
          />
        )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
        {result && (
          <motion.div
            key={result.id}
            role="status"
            aria-live="polite"
            onClick={() => doneRef.current?.()}
            initial={{ opacity: 0, scale: 0.86, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="pointer-events-auto cursor-pointer select-none"
          >
            {result.kind === 'win' ? <Win result={result} big={big} /> : result.kind === 'push' ? <Push result={result} /> : <Lose result={result} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Bet and payout in small print, so the big number is never a mystery. */
function Ledger({ stake, paid, tone }) {
  if (!stake) return null
  return (
    <p className={cn('mt-1 text-[11px] font-semibold tabular-nums', tone)}>
      Bet {formatCoins(stake)} · paid {formatCoins(paid)}
    </p>
  )
}

function Win({ result, big }) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="absolute -inset-10 -z-10 rounded-full blur-2xl"
        style={{ background: 'radial-gradient(closest-side, rgb(192 142 60 / 0.45), transparent)' }}
      />
      <div
        className="gold-frame overflow-hidden rounded-3xl px-7 py-5 text-center shadow-[0_28px_60px_-24px_rgb(4_14_10/0.95)] sm:px-10 sm:py-6"
        style={{ background: 'linear-gradient(165deg, #1b4634, #0c231a 70%)' }}
      >
        {/* a highlight sweeping across the brass, once */}
        <motion.div
          aria-hidden
          initial={{ x: '-120%' }}
          animate={{ x: '120%' }}
          transition={{ duration: 1.1, ease: 'easeInOut', delay: 0.15 }}
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-[linear-gradient(100deg,transparent,rgb(247_237_214/0.16),transparent)]"
        />
        <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.3em] text-gold-200">
          {big ? <Trophy size={13} /> : <Coins size={13} />}
          {result.label ?? (big ? 'Big win' : 'You win')}
        </p>
        <p
          className={cn(
            'mt-1 flex items-center justify-center font-display font-black tabular-nums text-gold-shimmer',
            big ? 'text-5xl sm:text-6xl' : 'text-4xl sm:text-5xl',
          )}
        >
          <Plus size={big ? 30 : 24} strokeWidth={3.5} className="-ml-1 text-gold-300" />
          {formatCoins(result.net)}
        </p>
        {result.detail && <p className="mt-1 text-sm font-semibold text-gold-100">{result.detail}</p>}
        <Ledger stake={result.stake} paid={result.paid} tone="text-gold-200/70" />
      </div>
    </div>
  )
}

function Lose({ result }) {
  // A round can pay something and still come up short of the stake; say so
  // rather than calling it a loss with no win at all.
  const short = result.paid > 0
  return (
    <div
      className="rounded-3xl border border-gold-300/20 px-7 py-4 text-center shadow-[0_22px_48px_-18px_rgb(4_14_10/0.95)] sm:px-9"
      style={{ background: 'linear-gradient(165deg, #184032, #0a1d16 75%)' }}
    >
      <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-haze">
        {result.label ?? (short ? 'Short of your bet' : 'No win')}
      </p>
      <p className="mt-0.5 flex items-center justify-center font-display text-4xl font-black tabular-nums text-ruby sm:text-[2.75rem]">
        <Minus size={22} strokeWidth={3.5} className="-ml-1" />
        {formatCoins(result.net)}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-haze">{result.detail || 'Better luck next round'}</p>
      {short && <Ledger stake={result.stake} paid={result.paid} tone="text-haze/70" />}
    </div>
  )
}

function Push({ result }) {
  return (
    <div
      className="rounded-3xl border border-gold-300/20 px-7 py-4 text-center shadow-[0_22px_48px_-18px_rgb(4_14_10/0.95)] sm:px-9"
      style={{ background: 'linear-gradient(165deg, #184032, #0a1d16 75%)' }}
    >
      <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.3em] text-teal">
        <RotateCcw size={13} /> {result.label ?? 'Push'}
      </p>
      {result.stake > 0 && <p className="mt-0.5 font-display text-3xl font-black tabular-nums text-mist">{formatCoins(result.stake)}</p>}
      <p className="mt-0.5 text-sm font-semibold text-haze">{result.detail || 'Your bet comes back'}</p>
    </div>
  )
}
