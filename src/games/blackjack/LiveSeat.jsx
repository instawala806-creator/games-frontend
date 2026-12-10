import { memo } from 'react'
import { motion } from 'motion/react'
import { UserRound } from 'lucide-react'
import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'
import PlayingCard from './PlayingCard'
import Chip from '../roulette/Chip'
import { handTotal, totalLabel } from './deal'

// One of the four seats at a live table: the player, their hand(s), their
// bet and, at the end, what they won. Empty seats offer "Sit".

const STEP = 0.42 // how far each card in a hand sits from the one before, in card widths
const MIN_HAND = 34 // narrowest a split hand gets, so its total still fits under it

const OUTCOME = {
  blackjack: ['Blackjack', 'bg-gold-300 text-ink-950'],
  win: ['Win', 'bg-gold-300 text-ink-950'],
  push: ['Push', 'bg-white text-ink-950'],
  lose: ['Lose', 'bg-ink-950/80 text-white/75'],
  bust: ['Bust', 'bg-ink-950/80 text-white/75'],
}

const SIDE_KIND = {
  perfect: 'Perfect pair',
  coloured: 'Coloured pair',
  mixed: 'Mixed pair',
  suitedTrips: 'Suited trips',
  straightFlush: 'Straight flush',
  trips: 'Trips',
  straight: 'Straight',
  flush: 'Flush',
}

function Hand({ hand, w, active, finished, showBet }) {
  const step = STEP
  const n = hand.cards.length
  const { total } = handTotal(hand.cards)
  const [label, tone] = OUTCOME[hand.outcome] ?? []
  const stackW = w + Math.max(0, n - 1) * w * step
  // Split hands stay as narrow as their cards: bet before the result, a short result after.
  const slim = showBet
  return (
    <div className={cn('flex flex-col items-center gap-1 rounded-xl p-1 transition-colors', active && 'bg-gold-300/15 ring-2 ring-gold-300/80')}>
      <div className="relative" style={{ width: w + Math.max(0, n - 1) * w * step, height: w * 1.4 + Math.max(0, n - 1) * w * 0.06 }}>
        {hand.cards.map((name, j) => (
          <PlayingCard key={j} name={name} w={w} className="absolute" style={{ left: j * w * step, top: (n - 1 - j) * w * 0.06 }} />
        ))}
      </div>
      <div className="flex min-h-5 flex-wrap items-center justify-center gap-0.5" style={slim ? { maxWidth: Math.max(stackW, MIN_HAND) } : undefined}>
        {n > 0 && (
          <span
            className={cn(
              'rounded-full py-0.5 font-extrabold tabular-nums shadow',
              slim ? 'px-1.5 text-[10px]' : 'px-2 text-[11px]',
              total > 21 ? 'bg-pink-500 text-white' : active ? 'bg-gold-300 text-ink-950' : 'bg-ink-950/80 text-white',
            )}
          >
            {totalLabel(hand.cards, finished)}
          </span>
        )}
        {hand.doubled && !slim && <span className="rounded-full bg-ruby/80 px-1.5 py-0.5 text-[10px] font-extrabold text-white">×2</span>}
        {finished && label && (
          <motion.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={cn('rounded-full py-0.5 font-extrabold uppercase', slim ? 'px-1.5 text-[9px]' : 'px-2 text-[10px] tracking-wider', tone)}
          >
            {label}
            {!slim && hand.payout > 0 && hand.outcome !== 'push' ? ` +${formatCoins(hand.payout)}` : ''}
          </motion.span>
        )}
      </div>
    </div>
  )
}

function Spot({ label, amount, size, onAdd, onClear, enabled }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      onContextMenu={(e) => {
        e.preventDefault()
        onClear?.()
      }}
      disabled={!enabled}
      aria-label={`${label}${amount ? `, ${formatCoins(amount)} coins` : ''}`}
      className={cn(
        'grid shrink-0 place-items-center rounded-full border-2 border-dashed transition-colors',
        amount ? 'border-gold-300/80 bg-gold-300/10' : 'border-white/40 bg-white/5',
        enabled ? 'hover:border-gold-200 hover:bg-gold-300/15' : 'cursor-default',
      )}
      style={{ width: size, height: size }}
    >
      {amount ? <Chip value={amount} size={size * 0.66} /> : <span className="px-0.5 text-[8px] font-extrabold uppercase leading-tight text-white/75">{label}</span>}
    </button>
  )
}

/** Card width that lets every hand fit in the seat's column (`perRow` hands side by side). */
function fitWidth(hands, w, colW, perRow) {
  if (!hands?.length || !colW) return w
  const base = hands.length > 1 ? w * 0.82 : w
  let fit = base
  for (let i = 0; i < hands.length; i += perRow) {
    const row = hands.slice(i, i + perRow)
    // a hand is w·(1 + STEP·(n−1)) wide plus 8px padding; 4px between hands
    const units = row.reduce((t, h) => t + 1 + STEP * Math.max(0, h.cards.length - 1), 0)
    const pad = row.length * 8 + (row.length - 1) * 4
    fit = Math.min(fit, (colW - pad) / units)
    // hands narrower than MIN_HAND still take MIN_HAND: make sure the row fits at that size too
    const tight = row.reduce((t, h) => t + Math.max(MIN_HAND, fit * (1 + STEP * Math.max(0, h.cards.length - 1))), 0)
    if (tight > colW - pad) fit *= (colW - pad) / tight
  }
  return Math.max(18, Math.floor(fit))
}

function LiveSeat({ seat, mine, canSit, onSit, turn, finished, w, colW, stake, betting, onSpot, onClearSpot, compact, sideEnabled }) {
  const { player, play } = seat
  const shownStake = mine ? stake : seat.stake
  const big = compact ? 44 : Math.round(Math.min(56, Math.max(44, w * 0.95)))
  const small = compact ? 28 : Math.round(big * 0.66)

  if (!player) {
    return (
      <div className="flex h-full flex-col items-center justify-end gap-1.5 pb-1">
        <button
          type="button"
          onClick={onSit}
          disabled={!canSit}
          className={cn(
            'grid place-items-center rounded-full border-2 border-dashed text-center transition-colors',
            canSit ? 'border-gold-300/70 bg-gold-300/10 text-gold-100 hover:bg-gold-300/25' : 'border-white/25 text-white/40',
          )}
          style={{ width: big + 4, height: big + 4 }}
          aria-label={`Sit at seat ${seat.index + 1}`}
        >
          <span className="text-[10px] font-extrabold uppercase tracking-wider">{canSit ? 'Sit' : 'Empty'}</span>
        </button>
        <span className="text-[10px] font-bold uppercase tracking-wider text-white/45">Seat {seat.index + 1}</span>
      </div>
    )
  }

  const hands = play?.hands ?? []
  const many = hands.length > 1
  const perRow = compact && hands.length > 2 ? 2 : Math.max(1, hands.length)
  const hw = fitWidth(hands, w, colW, perRow)
  const isTurn = turn === seat.index
  return (
    <div className="flex h-full flex-col items-center justify-end">
      <div
        className={cn(
          'flex max-w-full flex-col items-center gap-1 rounded-2xl px-1 pb-1 pt-1 transition-colors',
          isTurn && 'bg-gold-300/10',
          mine && 'ring-1 ring-gold-300/45',
        )}
      >
        {hands.length > 0 && (
          <div className="flex flex-wrap items-end justify-center gap-1" style={{ maxWidth: colW || undefined }}>
            {hands.map((h, i) => (
              <Hand key={i} hand={h} w={hw} active={isTurn && play.active === i && !finished} finished={finished} showBet={many} />
            ))}
          </div>
        )}

        {play && finished && (play.side.pairs || play.side.threes) && (
          <p className="max-w-full text-center text-[9px] font-bold uppercase leading-tight text-gold-100/90">
            {[play.side.pairs, play.side.threes]
              .filter(Boolean)
              .map((s) => (s.kind ? `${SIDE_KIND[s.kind]} +${formatCoins(s.payout)}` : 'Side: no win'))
              .join(' · ')}
          </p>
        )}

        <div className="flex items-end justify-center gap-1.5">
          {sideEnabled.pairs && <Spot label="PP" amount={shownStake?.pairs} size={small} enabled={mine && betting} onAdd={() => onSpot('pairs')} onClear={() => onClearSpot('pairs')} />}
          <Spot label={mine ? 'Bet' : '—'} amount={shownStake?.main} size={big} enabled={mine && betting} onAdd={() => onSpot('main')} onClear={() => onClearSpot('main')} />
          {sideEnabled.threes && <Spot label="21+3" amount={shownStake?.threes} size={small} enabled={mine && betting} onAdd={() => onSpot('threes')} onClear={() => onClearSpot('threes')} />}
        </div>

        <div
          className={cn(
            'flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
            mine ? 'bg-gold-300 text-ink-950' : 'bg-ink-950/70 text-white/90',
            player.away && 'opacity-60',
          )}
          title={player.name}
        >
          <UserRound size={11} className="shrink-0" />
          <span className="truncate">{mine ? 'You' : player.name}</span>
          {player.away && <span className="text-[9px] uppercase">· away</span>}
          {finished && play && play.returned !== play.wagered && (
            <span className={cn('ml-0.5 tabular-nums', mine ? '' : play.returned > play.wagered ? 'text-gold-200' : 'text-white/60')}>
              {play.returned > play.wagered ? '+' : '−'}
              {formatCoins(Math.abs(play.returned - play.wagered))}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export default memo(LiveSeat)
