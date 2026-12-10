import { memo } from 'react'
import { motion } from 'motion/react'
import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'
import PlayingCard from './PlayingCard'
import Chip from '../roulette/Chip'
import { handTotal, totalLabel } from './deal'

// The felt: dealer at the top, the player's hand(s) in the middle and the
// three betting circles (Perfect Pairs, main bet, 21+3) along the rail.

const OUTCOME = {
  blackjack: { text: 'Blackjack', tone: 'gold' },
  win: { text: 'Win', tone: 'gold' },
  push: { text: 'Push', tone: 'plain' },
  lose: { text: 'Lose', tone: 'dim' },
  bust: { text: 'Bust', tone: 'dim' },
}
const SIDE_KIND = {
  perfect: 'Perfect pair',
  coloured: 'Coloured pair',
  mixed: 'Mixed pair',
  suitedTrips: 'Suited trips',
  straightFlush: 'Straight flush',
  trips: 'Three of a kind',
  straight: 'Straight',
  flush: 'Flush',
}

function TotalBadge({ names, finished, highlight }) {
  if (!names.length) return null
  const { total } = handTotal(names)
  return (
    <span
      className={cn(
        'rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums shadow-md sm:text-sm',
        total > 21 ? 'bg-pink-500 text-white' : highlight ? 'bg-gold-300 text-ink-950' : 'bg-ink-950/80 text-white',
      )}
    >
      {totalLabel(names, finished)}
    </span>
  )
}

function Hand({ cards, w, step = 0.36 }) {
  const width = cards.length ? w + (cards.length - 1) * w * step : w
  return (
    <div className="relative" style={{ width, height: w * 1.4 + (cards.length - 1) * w * 0.05 }}>
      {cards.map(({ key, name, revealed }, j) => (
        <PlayingCard key={key} name={name} revealed={revealed} w={w} className="absolute" style={{ left: j * w * step, top: (cards.length - 1 - j) * w * 0.05 }} />
      ))}
    </div>
  )
}

function OutcomePill({ outcome, payout }) {
  const o = OUTCOME[outcome]
  if (!o) return null
  return (
    <motion.span
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={cn(
        'whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider shadow-lg sm:text-xs',
        o.tone === 'gold' && 'bg-gold-300 text-ink-950',
        o.tone === 'plain' && 'bg-white text-ink-950',
        o.tone === 'dim' && 'bg-ink-950/80 text-white/75',
      )}
    >
      {o.text}
      {payout > 0 && outcome !== 'push' ? ` +${formatCoins(payout)}` : ''}
    </motion.span>
  )
}

function BetSpot({ label, sub, amount, size, onAdd, onClear, disabled, result }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={onAdd}
        onContextMenu={(e) => {
          e.preventDefault()
          onClear?.()
        }}
        disabled={disabled}
        aria-label={`${label}${amount ? `, ${formatCoins(amount)} coins` : ''}`}
        className={cn(
          'relative grid place-items-center rounded-full border-2 border-dashed text-center transition-colors',
          amount ? 'border-gold-300/80 bg-gold-300/10' : 'border-white/45 bg-white/5',
          !disabled && 'hover:border-gold-200 hover:bg-gold-300/15',
          disabled && 'cursor-default',
        )}
        style={{ width: size, height: size }}
      >
        {amount ? (
          <Chip value={amount} size={size * 0.62} />
        ) : (
          <span className="px-1 text-[9px] font-extrabold uppercase leading-tight tracking-wider text-white/80 sm:text-[10px]">{label}</span>
        )}
      </button>
      <span className="h-4 text-[10px] font-bold uppercase tracking-wider text-white/70">{result ?? sub}</span>
    </div>
  )
}

function BlackjackTable({ config, display, stakes, finished, onSpot, onClearSpot, betting, w, compact, dense, children }) {
  const small = compact || dense
  const spot = compact ? [52, 70] : dense ? [50, 66] : [62, 84]
  const view = display?.view
  const shown = (key) => display?.visible.has(key)
  const dealerCards = view
    ? view.dealer.cards
        .map((name, j) => ({ key: `d${j}`, name: j === 1 && !display.flipped ? null : name, revealed: j !== 1 || display.flipped }))
        .filter((c) => shown(c.key))
    : []
  const dealerNames = dealerCards.filter((c) => c.name && c.revealed).map((c) => c.name)
  const hands = view
    ? view.hands.map((h, i) => ({
        ...h,
        cards: h.cards.map((name, j) => ({ key: `h${i}:${j}`, name, revealed: true })).filter((c) => shown(c.key)),
      }))
    : []
  const many = hands.length > 1
  const hw = many ? Math.round(w * (hands.length > 2 ? 0.7 : 0.85)) : w
  const sideResult = (s) => (finished && s ? (s.kind ? `${SIDE_KIND[s.kind]} +${formatCoins(s.payout)}` : 'No win') : null)
  const pays = config.blackjackPays === 1.5 ? '3 to 2' : '6 to 5'

  return (
    <div
      className="relative overflow-hidden border-[6px] border-[#6b4124] shadow-[inset_0_0_0_2px_rgb(217_184_115/0.5),inset_0_0_90px_rgb(4_14_10/0.5),0_22px_52px_rgb(4_14_10/0.6)] sm:border-8"
      style={{
        borderRadius: compact ? '28px 28px 48% 48% / 28px 28px 22% 22%' : '36px 36px 50% 50% / 36px 36px 30% 30%',
        background: 'radial-gradient(120% 90% at 50% 20%, #1c7f5d 0%, #14614a 55%, #0f4a38 100%)',
      }}
    >
      {/* Shoe and discard tray */}
      <div className="pointer-events-none absolute right-3 top-3 hidden sm:block" aria-hidden>
        <div className="relative h-16 w-14 rounded-lg bg-ink-950/60 shadow-lg ring-1 ring-gold-300/40">
          <div className="absolute inset-x-2 top-2 h-11 rounded-md bg-[linear-gradient(160deg,#1b5a44,#0f2a20)] ring-1 ring-white/40" />
        </div>
      </div>

      <div className={cn('relative flex flex-col items-center', compact ? 'gap-2 px-2 pb-8 pt-3' : dense ? 'gap-1.5 px-6 pb-5 pt-2' : 'gap-3 px-6 pb-10 pt-4')}>
        {/* Dealer */}
        <div className="flex min-h-[1px] flex-col items-center gap-1.5" style={{ minHeight: w * 1.4 + 26 }}>
          <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/60">Dealer</span>
          <div className="flex items-center gap-2">
            <Hand cards={dealerCards} w={w} step={0.62} />
          </div>
          <div className="flex h-6 items-center gap-2">
            <TotalBadge names={dealerNames} finished={finished} />
            {finished && view?.dealer.blackjack && <OutcomePill outcome="blackjack" />}
          </div>
        </div>

        {/* Printed rules */}
        <div className="pointer-events-none select-none text-center" aria-hidden>
          <p className={cn('font-display font-bold uppercase tracking-[0.2em] text-gold-200/90', small ? 'text-[11px]' : 'text-sm')}>Blackjack pays {pays}</p>
          <p className={cn('font-semibold uppercase tracking-[0.18em] text-white/55', small ? 'text-[8px]' : 'text-[10px]')}>
            Dealer {config.dealerHitsSoft17 ? 'hits soft 17' : 'stands on all 17s'} · Insurance pays 2 to 1
          </p>
        </div>

        {/* Player hands */}
        <div className="flex min-h-[1px] flex-wrap items-end justify-center gap-x-5 gap-y-3" style={{ minHeight: hw * 1.4 + 34 }}>
          {hands.map((h, i) => {
            const names = h.cards.map((c) => c.name)
            const active = !finished && view.phase === 'player' && view.active === i && !display.busy
            return (
              <div key={i} className={cn('flex flex-col items-center gap-1.5 rounded-2xl p-1.5 transition-colors', active && many && 'bg-gold-300/15 ring-2 ring-gold-300/70')}>
                <Hand cards={h.cards} w={hw} />
                <div className="flex h-6 items-center gap-1.5">
                  <TotalBadge names={names} finished={finished} highlight={active} />
                  {many && <span className="rounded-full bg-ink-950/70 px-2 py-0.5 text-[10px] font-bold tabular-nums text-gold-100">{formatCoins(h.bet)}</span>}
                  {h.doubled && <span className="rounded-full bg-ruby/80 px-1.5 py-0.5 text-[10px] font-extrabold text-white">×2</span>}
                  {finished && <OutcomePill outcome={h.outcome} payout={h.payout} />}
                </div>
              </div>
            )
          })}
        </div>

        {children}

        {/* Betting circles */}
        <div className={cn('flex items-end justify-center', small ? 'gap-5' : 'gap-10')}>
          {config.sideBets.perfectPairs.enabled && (
            <BetSpot
              label="Perfect Pairs"
              sub="Up to 25:1"
              amount={stakes.pairs}
              size={spot[0]}
              onAdd={() => onSpot('pairs')}
              onClear={() => onClearSpot('pairs')}
              disabled={!betting}
              result={sideResult(view?.side.pairs)}
            />
          )}
          <BetSpot
            label="Place bet"
            sub={`${formatCoins(config.minBet)}–${formatCoins(config.maxBet)}`}
            amount={stakes.main}
            size={spot[1]}
            onAdd={() => onSpot('main')}
            onClear={() => onClearSpot('main')}
            disabled={!betting}
          />
          {config.sideBets.twentyOnePlusThree.enabled && (
            <BetSpot
              label="21+3"
              sub="Up to 100:1"
              amount={stakes.threes}
              size={spot[0]}
              onAdd={() => onSpot('threes')}
              onClear={() => onClearSpot('threes')}
              disabled={!betting}
              result={sideResult(view?.side.threes)}
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default memo(BlackjackTable)
