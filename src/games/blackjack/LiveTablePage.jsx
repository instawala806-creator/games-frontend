import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, Eraser, LogOut, Repeat2, UserRound, Users, Volume2, VolumeX, WifiOff } from 'lucide-react'
import { api, formatCoins } from '../../lib/api'
import { useAuth } from '../../features/auth/useAuth'
import { useRealtime } from '../../features/realtime/realtimeContext'
import { OnlineBadge } from '../../features/realtime/LiveWinsPanel'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'
import { sfx } from '../slot/sound'
import PlayingCard from './PlayingCard'
import LiveSeat from './LiveSeat'
import BlackjackRules from './BlackjackRules'
import RoundResult from '../../design/ui/RoundResult'
import { roundResult } from '../../design/ui/roundOutcome'
import { ChipRack, MoveButtons, SmallButton, Stat } from './controls'
import { MOVES } from './moves'
import { handTotal, totalLabel } from './deal'

// Live table: up to four players share one dealer and one shoe. The server
// runs the table (timers, cards, money); this page only shows its state and
// sends the player's bet and moves.

const EMPTY = { main: 0, pairs: 0, threes: 0 }
const totalOf = (s) => s.main + s.pairs + s.threes
const CHIP_KEY = 'bj.chip'
const TABLE_KEY = 'bj.table'

const PHASE_TEXT = {
  idle: 'Waiting for players',
  betting: 'Place your bets',
  dealing: 'Dealing',
  insurance: 'Insurance',
  playing: 'Players act',
  dealer: 'Dealer plays',
  settled: 'Round over',
}

function useMedia(query) {
  const subscribe = useCallback(
    (cb) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    [query],
  )
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

function useViewport() {
  const subscribe = useCallback((cb) => {
    window.addEventListener('resize', cb)
    return () => window.removeEventListener('resize', cb)
  }, [])
  return useSyncExternalStore(subscribe, () => `${window.innerWidth}x${window.innerHeight}`, () => '1280x800')
    .split('x')
    .map(Number)
}

/** Width of an element, kept up to date. */
function useWidth() {
  const [el, setEl] = useState(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!el) return undefined
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [setEl, width]
}

/** Countdown bar for the current deadline (server clock, corrected for drift). */
function TimerBar({ deadline, offset, total, label }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline) return undefined
    const id = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(id)
  }, [deadline])
  if (!deadline) return <div className="h-6" />
  const left = Math.max(0, deadline - (now + offset))
  const pct = Math.min(100, (left / total) * 100)
  return (
    <div className="flex h-6 items-center gap-2" role="timer" aria-label={`${label}: ${Math.ceil(left / 1000)} seconds`}>
      <span className="w-24 shrink-0 truncate text-right text-[11px] font-bold uppercase tracking-wider text-white/70 sm:w-44" title={label}>{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
        <div className={cn('h-full rounded-full transition-[width] duration-200 ease-linear', pct < 30 ? 'bg-pink-400' : 'bg-gold-300')} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-6 text-[12px] font-extrabold tabular-nums text-white">{Math.ceil(left / 1000)}</span>
    </div>
  )
}

/** One line saying how the seat's hand was decided. */
function handsDetail(play, dealer) {
  const d = handTotal(dealer.cards.filter(Boolean)).total
  if (play.hands.some((h) => h.outcome === 'blackjack')) return 'Blackjack · pays 3 to 2'
  if (play.hands.length > 1) return `${play.hands.length} hands · dealer ${d}`
  const h = play.hands[0]
  if (h.outcome === 'bust') return `You bust with ${h.total}`
  if (d > 21) return `Dealer busts with ${d}`
  if (h.outcome === 'push') return `Both on ${h.total}`
  if (h.outcome === 'win') return `${h.total} beats dealer ${d}`
  return `Dealer ${d} beats your ${h.total}`
}

function Dealer({ dealer, w, finished }) {
  const names = dealer.cards.filter(Boolean)
  const n = dealer.cards.length
  const step = 0.62
  const bust = finished && handTotal(names).total > 21
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/60">Dealer</span>
      <div className="flex items-center gap-2">
        <div className="relative" style={{ width: w + Math.max(1, n - 1) * w * step, height: w * 1.4 }}>
          {n === 0 &&
            [0, 1].map((j) => (
              <div key={j} className="absolute rounded-[9%] border-2 border-dashed border-white/20" style={{ left: j * w * step, top: 0, width: w, height: w * 1.4 }} aria-hidden />
            ))}
          {dealer.cards.map((name, j) => (
            <PlayingCard key={j} name={name} w={w} className="absolute" style={{ left: j * w * step, top: 0 }} />
          ))}
        </div>
        {names.length > 0 && (
          <div className="flex flex-col items-start gap-1">
            <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums shadow', bust ? 'bg-pink-500 text-white' : 'bg-ink-950/80 text-white')}>
              {dealer.blackjack ? 'BJ' : totalLabel(names, finished || dealer.cards.every(Boolean))}
            </span>
            {bust && <span className="rounded-full bg-pink-500/90 px-2 py-0.5 text-[9px] font-extrabold uppercase text-white">Bust</span>}
          </div>
        )}
      </div>
    </div>
  )
}

export default function LiveTablePage() {
  const { user } = useAuth()
  const { socket, connected, identified, available } = useRealtime()
  const isPhone = useMedia('(max-width: 767px)')
  const [vw, vh] = useViewport()
  const [config, setConfig] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [tables, setTables] = useState([])
  const [tableId, setTableId] = useState(() => localStorage.getItem(TABLE_KEY) || 't1')
  const [state, setState] = useState(null)
  const [offset, setOffset] = useState(0)
  const [stake, setStake] = useState(EMPTY)
  const [lastStake, setLastStake] = useState(null)
  const [chipIndex, setChipIndex] = useState(() => Number(localStorage.getItem(CHIP_KEY) ?? 0))
  const [pending, setPending] = useState(false)
  const [muted, setMuted] = useState(sfx.muted)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [message, setMessage] = useState(null)
  const [seatsRef, seatsWidth] = useWidth()
  const [popup, setPopup] = useState(null) // the win/loss card over the table
  const prevRef = useRef(null)
  const keyRef = useRef(null)

  const flash = useCallback((text, tone = 'error') => setMessage((m) => ({ text, tone, at: (m?.at ?? 0) + 1 })), [])
  useEffect(() => {
    if (!message) return undefined
    const t = setTimeout(() => setMessage(null), 3500)
    return () => clearTimeout(t)
  }, [message])

  useEffect(() => {
    let alive = true
    Promise.all([api('/games/blackjack/config'), api('/games/blackjack/tables')])
      .then(([{ config }, { tables }]) => {
        if (!alive) return
        if (!config.enabled) throw new Error('Twenty-One Noir is closed right now. Please check back soon.')
        setConfig(config)
        setTables(tables)
        setChipIndex((i) => Math.min(Math.max(0, i), config.chips.length - 1))
        setTableId((id) => (tables.some((t) => t.id === id) ? id : (tables[0]?.id ?? id)))
      })
      .catch((err) => alive && setLoadError(err.message))
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => localStorage.setItem(CHIP_KEY, String(chipIndex)), [chipIndex])
  useEffect(() => localStorage.setItem(TABLE_KEY, tableId), [tableId])

  const send = useCallback(
    async (event, data = {}) => {
      if (!socket?.connected) {
        flash('Reconnecting to the table…')
        return null
      }
      if (!identified) {
        flash('Restoring your session — one moment.')
        return null
      }
      try {
        const res = await socket.timeout(8000).emitWithAck(event, data)
        if (!res.ok) {
          flash(res.error.message)
          return null
        }
        return res
      } catch {
        flash('The table did not answer. Please try again.')
        return null
      }
    },
    [socket, identified, flash],
  )

  // Watch the chosen table (again after every reconnect) and follow its state.
  useEffect(() => {
    if (!socket || !config) return undefined
    const onState = (s) => {
      if (s.id !== tableId) return
      setOffset(s.now - Date.now())
      // A new betting round starts from nothing (the last bet stays one tap away).
      setState((prev) => {
        if (s.phase === 'betting' && prev?.phase !== 'betting') {
          setStake(EMPTY)
          setPopup(null)
        }
        return s
      })
    }
    const onNotice = ({ text }) => flash(text, 'info')
    let alive = true
    let retry = null
    const watch = () =>
      socket
        .timeout(8000)
        .emitWithAck('bj:watch', { tableId })
        .then((res) => {
          if (!alive) return
          if (!res.ok) return flash(res.error.message)
          setOffset(res.state.now - Date.now())
          setState(res.state)
          setTables(res.tables)
        })
        .catch(() => {
          // No answer (slow network): ask again while the page is open.
          if (alive && socket.connected) retry = setTimeout(watch, 1500)
        })
    socket.on('bj:state', onState)
    socket.on('bj:notice', onNotice)
    socket.on('connect', watch)
    if (socket.connected) watch()
    return () => {
      alive = false
      clearTimeout(retry)
      socket.off('bj:state', onState)
      socket.off('bj:notice', onNotice)
      socket.off('connect', watch)
    }
  }, [socket, config, tableId, flash])

  const seats = state?.seats ?? []
  const mine = seats.find((s) => s.player?.id === user.id) ?? null
  const myPlay = mine?.play ?? null
  const phase = state?.phase ?? 'idle'
  const finished = phase === 'settled'
  const betting = phase === 'betting' || phase === 'idle'
  const myTurn = phase === 'playing' && state?.turn === mine?.index
  const placed = !!mine?.stake

  // Sounds: a card for every new card on the table, a flip for the hole card, a fanfare for my wins.
  useEffect(() => {
    if (!state) return
    const prev = prevRef.current
    prevRef.current = state
    if (!prev || prev.id !== state.id) return
    const count = (s) => s.dealer.cards.length + s.seats.reduce((t, x) => t + (x.play?.hands.reduce((u, h) => u + h.cards.length, 0) ?? 0), 0)
    if (count(state) > count(prev)) sfx.card()
    if (prev.dealer.cards[1] === null && state.dealer.cards[1]) sfx.flip()
    if (state.phase === 'settled' && prev.phase !== 'settled' && mine?.play) {
      const net = mine.play.returned - mine.play.wagered
      setPopup(
        roundResult({
          id: `${state.id}:${Date.now()}`,
          stake: mine.play.wagered,
          paid: mine.play.returned,
          detail: handsDetail(mine.play, state.dealer),
        }),
      )
      if (mine.play.hands.some((h) => h.outcome === 'blackjack')) sfx.blackjack()
      else if (net > 0) sfx.win(1)
      else if (net < 0) sfx.lose()
    }
    if (state.phase === 'playing' && state.turn === mine?.index && prev.turn !== state.turn) sfx.chip()
  }, [state, mine])

  const chips = config?.chips ?? []
  const chip = chips[chipIndex] ?? chips[0]
  const sideEnabled = { pairs: !!config?.sideBets.perfectPairs.enabled, threes: !!config?.sideBets.twentyOnePlusThree.enabled }

  const addChip = useCallback(
    (spot) => {
      if (!config || placed) return
      setStake((s) => {
        const max = spot === 'main' ? config.maxBet : spot === 'pairs' ? config.sideBets.perfectPairs.max : config.sideBets.twentyOnePlusThree.max
        const next = { ...s, [spot]: Math.min(max, s[spot] + chip) }
        if (totalOf(next) > user.balance) {
          flash('Not enough coins for that chip.')
          return s
        }
        sfx.chip()
        return next
      })
    },
    [config, placed, chip, user.balance, flash],
  )
  const clearSpot = useCallback((spot) => !placed && setStake((s) => ({ ...s, [spot]: 0 })), [placed])

  const sit = async (seat) => {
    sfx.unlock()
    setPending(true)
    await send('bj:sit', { tableId, seat })
    setPending(false)
  }
  const leave = async () => {
    setPending(true)
    await send('bj:leave')
    setPending(false)
  }
  const placeBet = async (s = stake) => {
    if (!s.main) return flash(s.pairs || s.threes ? 'Side bets need a main bet too.' : 'Tap the Bet circle to add a chip.', 'info')
    setPending(true)
    const res = await send('bj:bet', s)
    setPending(false)
    if (res) {
      setStake(res.stake)
      setLastStake(res.stake)
    }
  }
  const clearBet = async () => {
    if (placed) {
      setPending(true)
      await send('bj:clear')
      setPending(false)
    }
    setStake(EMPTY)
  }
  const move = useCallback(
    async (action) => {
      setPending(true)
      await send('bj:act', { action })
      setPending(false)
    },
    [send],
  )
  const switchTable = (id) => {
    if (id === tableId) return
    if (mine) return flash('Leave your seat before changing tables.', 'info')
    setState(null)
    setTableId(id)
  }
  const toggleSound = () => {
    sfx.setMuted(!muted)
    setMuted(!muted)
  }

  const cost = (action) => {
    if (!myPlay) return 0
    if (action === 'double' || action === 'split') return myPlay.hands[myPlay.active]?.bet ?? 0
    if (action === 'insurance') return Math.floor(myPlay.hands[0].bet / 2)
    return 0
  }
  const canAfford = (action) => cost(action) <= user.balance

  // Keyboard: H / S / D / P on my turn.
  useLayoutEffect(() => {
    keyRef.current = (e) => {
      if (!myTurn || pending || e.target.closest('input, textarea')) return
      const m = MOVES.find((x) => x.key.toLowerCase() === e.key.toLowerCase())
      if (m && myPlay?.actions.includes(m.id) && canAfford(m.id)) {
        e.preventDefault()
        move(m.id)
      }
    }
  })
  useEffect(() => {
    const on = (e) => keyRef.current?.(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  if (loadError) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-lg font-semibold text-white">{loadError}</p>
        <Link to="/lobby" className="mt-4 inline-block text-gold-200 underline">
          Back to the lobby
        </Link>
      </section>
    )
  }

  const live = config?.live
  const timerTotal =
    (phase === 'betting' ? live?.betSeconds : phase === 'insurance' ? live?.insuranceSeconds : phase === 'settled' ? live?.resultSeconds : live?.actionSeconds) * 1000
  const timerLabel = phase === 'playing' ? (myTurn ? 'Your turn' : `${seats[state?.turn]?.player?.name ?? 'Player'}'s turn`) : PHASE_TEXT[phase]

  // Card size follows the screen: the whole table, status line and controls fit without scrolling on desktop.
  const dense = !isPhone && vh < 760 // short laptop screens: tighter spacing so nothing scrolls
  const cardW = isPhone
    ? Math.round(Math.min(42, Math.max(30, vw * 0.1)))
    : Math.round(Math.max(32, Math.min(74, vw * (vw < 1024 ? 0.062 : 0.045), (vh - (dense ? 485 : 450)) / 2.75)))
  const twoRows = isPhone && vw < 600 // portrait phones: seats in a 2 × 2 grid; anything wider: one row of four
  const colW = seatsWidth ? Math.floor((seatsWidth - (twoRows ? 6 : 3 * 10)) / (twoRows ? 2 : 4)) : 0
  const insuranceOpen = phase === 'insurance' && myPlay && !myPlay.insurance
  const shownStake = placed ? mine.stake : stake

  const statusText = message ? (
    <motion.p key={message.at} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('font-semibold', message.tone === 'error' ? 'text-pink-200' : 'text-white')}>
      {message.text}
    </motion.p>
  ) : !mine ? (
    <p key="watch" className="text-haze">
      {seats.some((s) => !s.player) ? 'Pick an empty seat to join the game.' : 'All seats are taken: you are watching. Try another table.'}
    </p>
  ) : myTurn ? (
    <p key="turn" className="font-semibold text-gold-200">
      Your move{myPlay.hands.length > 1 ? ` · hand ${myPlay.active + 1} of ${myPlay.hands.length}` : ''}
      <span className="hidden font-normal text-haze md:inline"> · H hit · S stand · D double · P split</span>
    </p>
  ) : betting && !placed ? (
    <p key="bet" className="text-haze">
      {isPhone ? 'Tap your circles to add chips, then Place bet.' : 'Click your circles to add the chip · right-click clears · then Place bet.'}
    </p>
  ) : betting && placed ? (
    <p key="placed" className="text-haze">Bet placed. The deal starts when the timer ends or everyone has bet.</p>
  ) : finished && myPlay ? (
    <p key="result" className={cn('font-display text-lg font-semibold', myPlay.returned > myPlay.wagered ? 'text-gold-200' : 'text-white')}>
      {myPlay.returned > myPlay.wagered
        ? `You win ${formatCoins(myPlay.returned - myPlay.wagered)}`
        : myPlay.returned === myPlay.wagered
          ? 'Push: your bet comes back'
          : `You lose ${formatCoins(myPlay.wagered - myPlay.returned)}`}
    </p>
  ) : mine && !myPlay && !betting ? (
    <p key="next" className="text-haze">You join the next round.</p>
  ) : null

  const controls = (() => {
    if (!mine) return null
    if (insuranceOpen) {
      const bj = myPlay.hands[0].blackjack
      return (
        <div className="flex flex-wrap items-center justify-center gap-2" role="alertdialog" aria-label="Insurance">
          <p className="w-full text-center text-xs text-haze md:w-auto">
            {bj ? 'Dealer shows an Ace. Take a sure 1:1 win?' : `Dealer shows an Ace. Insurance costs ${formatCoins(cost('insurance'))}, pays 2:1.`}
          </p>
          <Button size="sm" onClick={() => move('insurance')} disabled={pending || !canAfford('insurance')}>
            {bj ? 'Even money' : `Insure ${formatCoins(cost('insurance'))}`}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => move('no-insurance')} disabled={pending}>
            No thanks
          </Button>
        </div>
      )
    }
    if (myTurn) return <MoveButtons round={{ actions: myPlay.actions }} onMove={move} disabled={pending} canAfford={canAfford} large={isPhone} />
    if (betting) {
      return (
        <div className="flex items-center gap-2">
          {!isPhone && (
            <div className="min-w-0 flex-1">
              <ChipRack chips={chips} selected={chipIndex} onSelect={setChipIndex} size={40} />
            </div>
          )}
          {isPhone && <div className="flex-1" />}
          <SmallButton icon={Eraser} label="Clear" onClick={clearBet} disabled={pending || (!placed && !totalOf(stake))} />
          {!placed && lastStake && !totalOf(stake) ? (
            <SmallButton icon={Repeat2} label="Rebet" onClick={() => placeBet(lastStake)} disabled={pending || totalOf(lastStake) > user.balance} />
          ) : null}
          <Button onClick={() => placeBet()} disabled={pending || placed || !stake.main} className="shrink-0">
            {placed ? 'Bet placed' : `Bet ${formatCoins(totalOf(stake))}`}
          </Button>
        </div>
      )
    }
    return null
  })()

  const pickerFor = (grid) => (
    <div className={cn('items-center gap-1.5', grid ? 'grid grid-cols-3' : 'flex overflow-x-auto [scrollbar-width:none]')}>
      {tables.map((t) => {
        const taken = t.id === state?.id ? seats.filter((s) => s.player).length : t.taken
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTable(t.id)}
            aria-pressed={t.id === tableId}
            className={cn(
              'flex min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-1 text-xs font-semibold transition-colors sm:px-3 sm:text-sm',
              !grid && 'shrink-0',
              t.id === tableId ? 'border-gold-300 bg-gold-300/20 text-gold-100' : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/10',
            )}
          >
            <span className="max-[359px]:hidden">{t.name}</span>
            <span className="hidden max-[359px]:inline">#{t.id.slice(1)}</span>
            <span className="inline-flex items-center gap-0.5 text-[11px] tabular-nums text-white/70">
              <Users size={11} /> {taken}/{t.seats}
            </span>
          </button>
        )
      })}
    </div>
  )

  return (
    <section className={cn('mx-auto max-w-7xl px-2 pb-[calc(11rem+env(safe-area-inset-bottom))] pt-2 sm:px-6', dense ? 'md:pb-2 md:pt-1' : 'md:pb-6 md:pt-3')}>
      {/* Top bar: on wider screens the table picker sits in the same row */}
      <div className={cn('flex items-center justify-between gap-2', dense ? 'mb-1' : 'mb-2')}>
        <Link to="/lobby" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-white/85 hover:text-white">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Lobby</span>
        </Link>
        <div className="flex min-w-0 flex-col items-center lg:items-start">
          <h1 className="truncate font-display text-lg font-semibold sm:text-xl">
            <span className="text-gold-shimmer">Twenty-One Noir</span> <span className="text-sm font-semibold text-white/70">Live</span>
          </h1>
          <OnlineBadge className="lg:hidden" />
        </div>
        <div className="hidden min-w-0 flex-1 justify-center lg:flex">{pickerFor(false)}</div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Link to="/play/blackjack/solo" className="mr-1 hidden rounded-full border border-white/20 px-3 py-1.5 text-sm font-semibold text-white/80 hover:bg-white/10 lg:inline-block">
            Play solo
          </Link>
          <button type="button" onClick={() => setRulesOpen(true)} className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10" aria-label="Rules and payouts" title="Rules and payouts">
            <BookOpen size={20} />
          </button>
          <button type="button" onClick={toggleSound} className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} aria-pressed={!muted}>
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </div>
      <div className="mb-2 flex items-center gap-2 lg:hidden">
        <div className="min-w-0 flex-1">{pickerFor(true)}</div>
        <Link to="/play/blackjack/solo" className="shrink-0 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10">
          Solo
        </Link>
      </div>

      {!available || (!connected && !state) ? (
        <div className="glass mx-auto mt-10 max-w-md rounded-3xl p-6 text-center">
          <WifiOff className="mx-auto mb-2 text-gold-200" />
          <p className="font-semibold text-white">{available ? 'Connecting to the live table…' : 'Live tables are not reachable right now.'}</p>
          <p className="mt-1 text-sm text-haze">You can still play a private hand against the dealer.</p>
          <Link to="/play/blackjack/solo" className="mt-4 inline-block">
            <Button>Play solo</Button>
          </Link>
        </div>
      ) : !state || !config ? (
        <div className="mt-16 text-center text-haze">Opening the table…</div>
      ) : (
        <>
          <div
            className="relative overflow-hidden border-[6px] border-[#6b4124] shadow-[inset_0_0_0_2px_rgb(217_184_115/0.5),inset_0_0_90px_rgb(4_14_10/0.5),0_22px_52px_rgb(4_14_10/0.6)] sm:border-8"
            style={{
              borderRadius: isPhone ? '26px 26px 50% 50% / 26px 26px 44px 44px' : dense ? '30px 30px 50% 50% / 30px 30px 64px 64px' : '34px 34px 50% 50% / 34px 34px 96px 96px',
              background: 'radial-gradient(120% 90% at 50% 20%, #1c7f5d 0%, #14614a 55%, #0f4a38 100%)',
            }}
          >
            <div className="pointer-events-none absolute right-3 top-3 hidden sm:block" aria-hidden>
              <div className="relative h-16 w-14 rounded-lg bg-ink-950/60 shadow-lg ring-1 ring-gold-300/40">
                <div className="absolute inset-x-2 top-2 h-11 rounded-md bg-[linear-gradient(160deg,#1b5a44,#0f2a20)] ring-1 ring-white/40" />
              </div>
            </div>
            {state.history.length > 0 && (
              <div className="absolute left-4 top-3 hidden max-w-[28%] flex-wrap items-center gap-1 sm:flex" aria-label="Dealer's last results">
                <span className="mr-0.5 text-[9px] font-bold uppercase tracking-wider text-white/50">Dealer last</span>
                {state.history.slice(0, 8).map((h, i) => (
                  <span key={i} className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums', h === 'Bust' ? 'bg-pink-500/70 text-white' : 'bg-ink-950/60 text-white/80')}>
                    {h}
                  </span>
                ))}
              </div>
            )}

            <div className={cn('relative flex flex-col items-center', isPhone ? 'gap-1 px-2 pb-7 pt-2' : dense ? 'gap-0.5 px-[5%] pb-2 pt-1' : 'gap-1 px-[5%] pb-4 pt-2')}>
              <Dealer dealer={state.dealer} w={isPhone ? cardW + 4 : cardW + 6} finished={finished} />

              <div className="pointer-events-none select-none text-center" aria-hidden>
                <p className={cn('font-display font-bold uppercase tracking-[0.2em] text-gold-200/90', isPhone ? 'text-[10px]' : 'text-xs')}>
                  Blackjack pays {config.blackjackPays === 1.5 ? '3 to 2' : '6 to 5'}
                </p>
                <p className={cn('font-semibold uppercase tracking-[0.18em] text-white/55', isPhone ? 'text-[7px]' : 'text-[9px]', dense && 'hidden')}>
                  Dealer {config.dealerHitsSoft17 ? 'hits soft 17' : 'stands on all 17s'} · Insurance pays 2 to 1 · Bets {formatCoins(config.minBet)}–{formatCoins(config.maxBet)}
                </p>
              </div>

              <div className="w-full max-w-2xl px-2">
                <TimerBar deadline={state.deadline} offset={offset} total={timerTotal || 15000} label={timerLabel} />
              </div>

              {/* Four seats, in an arc on wide screens */}
              <div ref={seatsRef} className={cn('grid w-full', twoRows ? 'grid-cols-2 gap-x-1.5 gap-y-2' : 'grid-cols-4 gap-x-2.5')}>
                {seats.map((s, i) => (
                  // Outer seats sit higher, following the curve of the table.
                  <div key={s.index} className={cn('min-w-0', !twoRows && (i === 0 || i === seats.length - 1) ? (dense || isPhone ? 'pb-7' : 'pb-12') : !twoRows ? 'pb-1' : '')}>
                    <LiveSeat
                      seat={s}
                      mine={s.player?.id === user.id}
                      canSit={!mine && !pending && !!user}
                      onSit={() => sit(s.index)}
                      turn={phase === 'playing' ? state.turn : null}
                      finished={finished}
                      w={cardW}
                      colW={colW}
                      stake={shownStake}
                      betting={betting && !placed && !pending}
                      onSpot={addChip}
                      onClearSpot={clearSpot}
                      compact={isPhone}
                      sideEnabled={sideEnabled}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={cn("min-h-6 text-center text-sm", dense ? "mt-0.5" : "mt-1.5")} role="status" aria-live="polite">
            <AnimatePresence mode="wait">{statusText}</AnimatePresence>
          </div>

          {/* Controls: a panel on wider screens, a dock on phones */}
          <div
            className={cn(
              isPhone
                ? 'fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink-900/92 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl'
                : cn('glass gold-frame mx-auto mt-1 max-w-4xl rounded-3xl px-4', dense ? 'py-1.5' : 'py-2.5'),
            )}
          >
            {/* Phones: chips, moves or the insurance question get a full row of their own */}
            {isPhone && mine && betting && !placed && !insuranceOpen && (
              <div className="-mt-1 mb-1 flex justify-center">
                <ChipRack chips={chips} selected={chipIndex} onSelect={setChipIndex} size={36} />
              </div>
            )}
            {isPhone && (myTurn || insuranceOpen) && <div className="mb-2">{controls}</div>}
            <div className="flex items-center gap-3">
              <div className="flex w-24 shrink-0 flex-col gap-0.5 sm:w-32">
                <Stat label="Balance" value={formatCoins(user.balance)} />
              </div>
              <div className="min-w-0 flex-1">
                {(isPhone && (myTurn || insuranceOpen) ? null : controls) ?? (
                  <p className="py-3 text-center text-sm text-haze">
                    {!mine ? 'Sit at an empty seat to play.' : myTurn ? 'Your move' : insuranceOpen ? 'Take insurance?' : finished ? 'Next round starts in a moment.' : myPlay ? 'Waiting for the other players…' : 'Wait for the next round to bet.'}
                  </p>
                )}
              </div>
              {mine && (
                <button
                  type="button"
                  onClick={leave}
                  disabled={pending}
                  className="flex h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/20 bg-white/5 px-2 text-[10px] font-bold uppercase tracking-wide text-white/80 hover:bg-white/10 disabled:opacity-40"
                  title={myPlay && !finished ? 'You leave after this round' : 'Leave your seat'}
                >
                  <LogOut size={16} />
                  {mine.player.leaving ? 'Leaving' : 'Leave'}
                </button>
              )}
              {!mine && (
                <span className="hidden shrink-0 items-center gap-1 text-xs text-haze sm:inline-flex">
                  <UserRound size={14} /> Watching
                </span>
              )}
            </div>
          </div>
        </>
      )}

      <RoundResult result={popup} onDone={() => setPopup(null)} />
      <BlackjackRules open={rulesOpen} onClose={() => setRulesOpen(false)} config={config} />
    </section>
  )
}
