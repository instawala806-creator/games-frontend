import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, Eraser, LoaderCircle, Repeat2, Undo2, Volume2, VolumeX, Zap } from 'lucide-react'
import { api, formatCoins } from '../../lib/api'
import { useAuth } from '../../features/auth/useAuth'
import { useRealtime } from '../../features/realtime/realtimeContext'
import LiveWinsPanel, { OnlineBadge } from '../../features/realtime/LiveWinsPanel'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'
import { sfx } from '../slot/sound'
import BlackjackTable from './BlackjackTable'
import BlackjackRules from './BlackjackRules'
import RoundResult from '../../design/ui/RoundResult'
import { roundResult } from '../../design/ui/roundOutcome'
import { planDeal, slotsOf } from './deal'
import { ChipRack, MoveButtons, RecentHands, SmallButton, Stat } from './controls'
import { MOVES } from './moves'

const TURBO_KEY = 'ng-bj-turbo'
const CHIP_KEY = 'ng-bj-chip'
const EMPTY = { main: 0, pairs: 0, threes: 0 }
const totalOf = (s) => s.main + s.pairs + s.threes
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

/** POSTs with the same requestId again if the network drops (the server replays it). */
async function post(path, body) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api(path, { method: 'POST', body })
    } catch (err) {
      if (err.code !== 'NETWORK' || attempt >= 2) throw err
      await sleep(500 * (attempt + 1))
    }
  }
}

/** Stakes of a round that was already on the table (resumed after a reload). */
function stakesOf(round) {
  const h = round.hands[0]
  return { main: h.doubled ? h.bet / 2 : h.bet, pairs: round.side.pairs?.bet ?? 0, threes: round.side.threes?.bet ?? 0 }
}

function summaryOf(round) {
  const net = round.returned - round.wagered
  const result = round.hands.some((h) => h.outcome === 'blackjack') ? 'blackjack' : net > 0 ? 'win' : net < 0 ? 'lose' : 'push'
  return { id: round.id, result, net, wagered: round.wagered, dealerTotal: round.dealer.total, totals: round.hands.map((h) => h.total) }
}

/** One line saying how the hand was decided. */
function handsDetail(r) {
  const d = r.dealer.total
  if (r.hands.some((h) => h.outcome === 'blackjack')) return 'Blackjack · pays 3 to 2'
  if (r.hands.length > 1) return `${r.hands.length} hands · dealer ${d}`
  const h = r.hands[0]
  if (h.outcome === 'bust') return `You bust with ${h.total}`
  if (d > 21) return `Dealer busts with ${d}`
  if (h.outcome === 'push') return `Both on ${h.total}`
  if (h.outcome === 'win') return `${h.total} beats dealer ${d}`
  return `Dealer ${d} beats your ${h.total}`
}

function DealButton({ onClick, disabled, busy, label, size = 76 }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffe9a8,#c08e3c_55%,#b07d1c)] text-ink-950 shadow-[0_0_0_4px_rgb(255_233_168/0.35),0_10px_30px_rgb(228_178_70/0.45)] transition-transform enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-45"
    >
      {busy ? <LoaderCircle size={24} className="animate-spin" /> : <span className="font-display text-sm font-black uppercase tracking-wider">{label}</span>}
    </button>
  )
}

export default function BlackjackGamePage() {
  const { user, setBalance } = useAuth()
  const { holdBalance } = useRealtime()
  const isPhone = useMedia('(max-width: 767px)')
  const [vw, vh] = useViewport()
  const [config, setConfig] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [recent, setRecent] = useState([])
  const [stakes, setStakes] = useState(EMPTY)
  const [history, setHistory] = useState([])
  const [lastStakes, setLastStakes] = useState(null)
  const [round, setRound] = useState(null)
  const [display, setDisplay] = useState(null) // { view, visible, flipped, busy }
  const [busy, setBusy] = useState(false)
  const [chipIndex, setChipIndex] = useState(() => Number(localStorage.getItem(CHIP_KEY) ?? 0))
  const [turbo, setTurbo] = useState(() => localStorage.getItem(TURBO_KEY) === '1')
  const [muted, setMuted] = useState(sfx.muted)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [message, setMessage] = useState(null)
  const [banner, setBanner] = useState(null)
  const [popup, setPopup] = useState(null) // the win/loss card over the table

  const stakesRef = useRef(stakes)
  const roundRef = useRef(round)
  const busyRef = useRef(false)
  const balanceRef = useRef(user.balance)
  const turboRef = useRef(turbo)
  useLayoutEffect(() => {
    stakesRef.current = stakes
    roundRef.current = round
    balanceRef.current = user.balance
    turboRef.current = turbo
  })
  const setBusyNow = (b) => {
    busyRef.current = b
    setBusy(b)
  }
  const flash = (text, tone = 'error') => setMessage((m) => ({ text, tone, at: (m?.at ?? 0) + 1 }))

  const showStill = (view) => setDisplay({ view, visible: new Set(slotsOf(view)), flipped: view.dealer.cards[1] !== null, busy: false })

  useEffect(() => {
    let alive = true
    Promise.all([api('/games/blackjack/config'), api('/games/blackjack/session')])
      .then(([{ config }, session]) => {
        if (!alive) return
        if (!config.enabled) throw new Error('Twenty-One Noir is closed right now. Please check back soon.')
        setConfig(config)
        setRecent(session.recent)
        setBalance(session.balance)
        setChipIndex((i) => Math.min(Math.max(0, i), config.chips.length - 1))
        if (session.round) {
          // An unfinished hand: put it back on the table exactly as it was.
          setRound(session.round)
          setStakes(stakesOf(session.round))
          showStill(session.round)
        }
      })
      .catch((err) => alive && setLoadError(err.message))
    return () => {
      alive = false
    }
  }, [setBalance])

  useEffect(() => localStorage.setItem(TURBO_KEY, turbo ? '1' : '0'), [turbo])
  useEffect(() => localStorage.setItem(CHIP_KEY, String(chipIndex)), [chipIndex])
  useEffect(() => () => holdBalance(false), [holdBalance])
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 3200)
    return () => clearTimeout(t)
  }, [message])

  const chip = config?.chips[chipIndex] ?? 0
  const phase = !round ? 'betting' : round.phase === 'settled' ? 'result' : 'playing'
  const animating = !!display?.busy
  const finished = phase === 'result' && !animating

  /** Plays the new cards one by one, then hands control back. */
  const animate = async (prev, next) => {
    const { keep, steps } = planDeal(prev, next)
    const visible = new Set(keep)
    let flipped = prev ? prev.dealer.cards[1] !== null : false
    setDisplay({ view: next, visible: new Set(visible), flipped, busy: true })
    const fast = turboRef.current
    for (const step of steps) {
      const dealer = step.flip || step.key?.startsWith('d')
      await sleep(fast ? 170 : dealer && prev ? 560 : 380)
      if (step.flip) {
        flipped = true
        sfx.flip()
      } else {
        visible.add(step.key)
        sfx.card()
      }
      setDisplay({ view: next, visible: new Set(visible), flipped, busy: true })
    }
    await sleep(fast ? 150 : 350)
    setDisplay({ view: next, visible, flipped, busy: false })
  }

  const announce = (r) => {
    const s = summaryOf(r)
    setRecent((list) => [s, ...list].slice(0, 20))
    if (s.result === 'blackjack') sfx.blackjack()
    else if (r.returned > r.wagered) sfx.win(r.returned >= r.wagered * 3 ? 2 : 1)
    else if (s.net < 0) sfx.lose()
    const text =
      s.net > 0 ? `You win ${formatCoins(r.returned)}` : s.net === 0 ? (r.returned > 0 ? 'Push: bet returned' : 'No bet') : r.returned > 0 ? `Returned ${formatCoins(r.returned)}` : 'Dealer wins'
    setBanner((b) => ({ text, good: s.net > 0, at: (b?.at ?? 0) + 1 }))
    setPopup(roundResult({ id: r.id, stake: r.wagered, paid: r.returned, detail: handsDetail(r) }))
  }

  const finishMove = (res) => {
    holdBalance(false)
    setBalance(res.balance)
    if (res.round.phase === 'settled') announce(res.round)
    setBusyNow(false)
  }

  // ------------------------------------------------------------ betting

  const beginBetting = () => {
    if (roundRef.current?.phase === 'settled') {
      roundRef.current = null
      setRound(null)
      setDisplay(null)
      setBanner(null)
      setPopup(null)
      stakesRef.current = EMPTY
      setStakes(EMPTY)
      setHistory([])
    }
    return stakesRef.current
  }

  const checkStakes = (s) => {
    if (s.main > config.maxBet) return `Table maximum is ${formatCoins(config.maxBet)}.`
    if (s.pairs > config.sideBets.perfectPairs.max) return `Perfect Pairs maximum is ${formatCoins(config.sideBets.perfectPairs.max)}.`
    if (s.threes > config.sideBets.twentyOnePlusThree.max) return `21+3 maximum is ${formatCoins(config.sideBets.twentyOnePlusThree.max)}.`
    if (totalOf(s) > balanceRef.current) return 'Not enough coins for that bet.'
    return null
  }

  const setNewStakes = (next, prev) => {
    stakesRef.current = next
    setStakes(next)
    setHistory((h) => [...h, prev])
  }

  const addChip = (spot) => {
    if (!config || busyRef.current || (roundRef.current && roundRef.current.phase !== 'settled')) return
    sfx.unlock()
    const cur = beginBetting()
    const next = { ...cur, [spot]: cur[spot] + chip }
    const err = checkStakes(next)
    if (err) return flash(err)
    sfx.chip()
    setNewStakes(next, cur)
  }

  const clearSpot = (spot) => {
    if (busyRef.current || roundRef.current) return
    const cur = stakesRef.current
    if (!cur[spot]) return
    sfx.click()
    setNewStakes({ ...cur, [spot]: 0 }, cur)
  }

  const undo = () => {
    if (busyRef.current || !history.length || roundRef.current) return
    sfx.click()
    const prev = history[history.length - 1]
    stakesRef.current = prev
    setStakes(prev)
    setHistory((h) => h.slice(0, -1))
  }

  const clearAll = () => {
    if (busyRef.current || roundRef.current || !totalOf(stakesRef.current)) return
    sfx.click()
    setNewStakes(EMPTY, stakesRef.current)
  }

  const doubleStakes = () => {
    if (busyRef.current || roundRef.current) return
    const cur = stakesRef.current
    const next = { main: cur.main * 2, pairs: cur.pairs * 2, threes: cur.threes * 2 }
    const err = checkStakes(next)
    if (err) return flash(err)
    sfx.chip()
    setNewStakes(next, cur)
  }

  const rebet = () => {
    if (busyRef.current || !lastStakes) return
    const cur = beginBetting()
    const err = checkStakes(lastStakes)
    if (err) return flash(err)
    sfx.chip()
    setNewStakes(lastStakes, cur)
  }

  // --------------------------------------------------------------- play

  const deal = async (s = stakesRef.current) => {
    if (!config || busyRef.current) return
    sfx.unlock()
    if (s.main < config.minBet) return flash(`Place a bet of at least ${formatCoins(config.minBet)} on the main circle.`)
    const err = checkStakes(s)
    if (err) return flash(err)
    const cost = totalOf(s)
    const before = balanceRef.current
    setBusyNow(true)
    holdBalance(true)
    setBalance(before - cost)
    setBanner(null)
    setPopup(null)
    let res
    try {
      res = await post('/games/blackjack/deal', {
        bet: s.main,
        side: { ...(s.pairs && { pairs: s.pairs }), ...(s.threes && { threes: s.threes }) },
        requestId: crypto.randomUUID(),
      })
    } catch (e) {
      holdBalance(false)
      setBalance(before)
      setBusyNow(false)
      if (e.code === 'ROUND_IN_PROGRESS') {
        const session = await api('/games/blackjack/session').catch(() => null)
        if (session?.round) {
          setRound(session.round)
          setStakes(stakesOf(session.round))
          showStill(session.round)
        }
      }
      return flash(e.message)
    }
    stakesRef.current = s
    setStakes(s)
    setHistory([])
    setLastStakes(s)
    roundRef.current = res.round
    setRound(res.round)
    await animate(null, res.round)
    finishMove(res)
  }

  const moveCost = (id, r) => {
    if (!r) return 0
    if (id === 'double' || id === 'split') return r.hands[r.active]?.bet ?? 0
    if (id === 'insurance') return Math.floor(r.hands[0].bet / 2)
    return 0
  }
  const canAfford = (id) => moveCost(id, round) <= user.balance

  const move = async (id) => {
    const r = roundRef.current
    if (!r || busyRef.current || !r.actions.includes(id)) return
    sfx.unlock()
    const cost = moveCost(id, r)
    if (cost > balanceRef.current) return flash('Not enough coins for that.')
    const before = balanceRef.current
    setBusyNow(true)
    holdBalance(true)
    if (cost) setBalance(before - cost)
    if (id === 'double' || id === 'split') sfx.chip()
    let res
    try {
      res = await post('/games/blackjack/action', { roundId: r.id, seq: r.seq, action: id, requestId: crypto.randomUUID() })
    } catch (e) {
      holdBalance(false)
      setBusyNow(false)
      if (e.code === 'STALE_ROUND' && e.details?.round) {
        // Another tab or a retry moved the hand on: show the table as it is now.
        setBalance(e.details.balance)
        roundRef.current = e.details.round
        setRound(e.details.round)
        showStill(e.details.round)
        return flash('The table was updated.', 'info')
      }
      setBalance(before)
      return flash(e.message)
    }
    roundRef.current = res.round
    setRound(res.round)
    await animate(r, res.round)
    finishMove(res)
  }

  const primary = () => {
    if (phase === 'playing') return
    if (phase === 'result') return deal(lastStakes ?? stakesRef.current)
    if (!totalOf(stakesRef.current) && lastStakes) return deal(lastStakes)
    return deal()
  }

  // Keyboard: H/S/D/P to play, Space or Enter to deal.
  const keyRef = useRef(null)
  const onKey = (e) => {
    if (e.target.closest('input, textarea, select, [role=dialog]')) return
    const k = e.key.toLowerCase()
    const r = roundRef.current
    if (r && r.phase === 'player') {
      const m = MOVES.find((x) => x.key.toLowerCase() === k)
      if (m) {
        e.preventDefault()
        move(m.id)
      }
      return
    }
    if (e.key === ' ' || e.key === 'Enter') {
      if (e.target.closest('button, a')) return
      e.preventDefault()
      primary()
    }
  }
  useEffect(() => {
    keyRef.current = onKey
  })
  useEffect(() => {
    const h = (e) => keyRef.current?.(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const toggleSound = () => {
    const next = !muted
    sfx.setMuted(next)
    setMuted(next)
    if (!next) sfx.unlock()
  }

  if (loadError) {
    return (
      <section className="mx-auto max-w-lg px-6 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold">Twenty-One Noir is unavailable</h1>
        <p className="mt-3 text-haze">{loadError}</p>
        <Button to="/lobby" className="mt-6">
          Back to the lobby
        </Button>
      </section>
    )
  }
  if (!config) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-haze">
        <LoaderCircle className="animate-spin" />
      </div>
    )
  }

  // Card size follows the screen: wide enough to read, short enough to fit.
  const dense = !isPhone && vh < 780
  // lg: controls beside the table; md: control bar below it.
  const reserve = vw >= 1024 ? (dense ? 425 : 470) : dense ? 500 : 540
  const cardW = isPhone ? Math.round(Math.min(62, Math.max(44, vw * 0.15))) : Math.round(Math.max(46, Math.min(86, vw * 0.062, (vh - reserve) / 2.8)))
  const shownStakes = phase === 'betting' && !totalOf(stakes) ? EMPTY : stakes
  const staked = phase === 'betting' ? totalOf(stakes) : round.wagered
  const lastWin = finished ? round.returned : 0
  const insurance = round?.phase === 'insurance' && !animating
  const playerTurn = round?.phase === 'player'
  const primaryLabel = phase === 'result' ? 'Rebet' : 'Deal'
  const primaryDisabled = busy || (phase === 'betting' && !stakes.main && !lastStakes) || phase === 'playing'

  const insurancePrompt = insurance && (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass z-10 flex flex-col items-center gap-2 rounded-2xl px-4 py-3 text-center"
      role="alertdialog"
      aria-label="Insurance"
    >
      <p className="font-display text-base font-semibold text-white">{round.hands[0].blackjack ? 'Even money?' : 'Insurance?'}</p>
      <p className="max-w-xs text-xs text-haze">
        {round.hands[0].blackjack
          ? `The dealer shows an Ace. Take a sure 1:1 win (${formatCoins(round.hands[0].bet * 2)}) instead of risking a push.`
          : `The dealer shows an Ace. Insurance costs ${formatCoins(moveCost('insurance', round))} and pays 2:1 if the dealer has Blackjack.`}
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => move('insurance')} disabled={busy || !canAfford('insurance')}>
          {round.hands[0].blackjack ? 'Take even money' : `Insure ${formatCoins(moveCost('insurance', round))}`}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => move('no-insurance')} disabled={busy}>
          No thanks
        </Button>
      </div>
    </motion.div>
  )

  const statusLine = (
    <div className="min-h-6 text-center text-sm" role="status" aria-live="polite">
      <AnimatePresence mode="wait">
        {message ? (
          <motion.p key={message.at} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('font-semibold', message.tone === 'error' ? 'text-pink-200' : 'text-white')}>
            {message.text}
          </motion.p>
        ) : finished && banner ? (
          <motion.p key={banner.at} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className={cn('font-display text-lg font-semibold', banner.good ? 'text-gold-200' : 'text-white')}>
            {banner.text}
          </motion.p>
        ) : playerTurn && !animating ? (
          <p className="text-haze">
            Your move{round.hands.length > 1 ? ` · hand ${round.active + 1} of ${round.hands.length}` : ''}
            <span className="hidden md:inline"> · H hit · S stand · D double · P split</span>
          </p>
        ) : phase === 'betting' ? (
          <p className="text-haze">
            {isPhone ? 'Tap a circle to add the chip' : 'Click a circle to add the selected chip · right-click to clear it · Space to deal'}
          </p>
        ) : null}
      </AnimatePresence>
    </div>
  )

  return (
    <section className="mx-auto max-w-7xl px-3 pb-[calc(12.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 md:pb-6 md:pt-3">
      {/* Top bar */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <Link to="/lobby" className="inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-white/85 hover:text-white">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Lobby</span>
        </Link>
        <div className="flex min-w-0 flex-col items-center">
          <h1 className="truncate font-display text-lg font-semibold sm:text-xl">
            <span className="text-gold-shimmer">Twenty-One Noir</span>
          </h1>
          <OnlineBadge className="md:hidden" />
        </div>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={() => setTurbo((t) => !t)}
            aria-pressed={turbo}
            className={cn('grid h-10 w-10 place-items-center rounded-full hover:bg-white/10', turbo ? 'text-gold-300' : 'text-white')}
            aria-label={turbo ? 'Turbo on' : 'Turbo off'}
            title="Turbo: faster dealing"
          >
            <Zap size={20} fill={turbo ? 'currentColor' : 'none'} />
          </button>
          <button type="button" onClick={() => setRulesOpen(true)} className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10" aria-label="Rules and payouts" title="Rules and payouts">
            <BookOpen size={20} />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
            aria-pressed={!muted}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="min-w-0">
          <div className="mx-auto">
            <BlackjackTable
              config={config}
              display={display}
              stakes={shownStakes}
              finished={finished}
              onSpot={addChip}
              onClearSpot={clearSpot}
              betting={!busy && phase !== 'playing'}
              w={cardW}
              compact={isPhone}
              dense={dense}
            >
              {insurancePrompt}
            </BlackjackTable>
          </div>

          <div className="mt-1.5">{statusLine}</div>

          {/* Desktop controls */}
          <div className="glass gold-frame mt-1 hidden items-center gap-3 rounded-3xl px-4 py-2.5 md:flex lg:hidden">
            <div className="flex w-28 shrink-0 flex-col gap-1 lg:w-32">
              <Stat label="Balance" value={formatCoins(user.balance)} />
              <Stat label={lastWin ? 'Win' : 'Total bet'} value={formatCoins(lastWin || staked)} highlight={lastWin > 0} />
            </div>
            <div className="flex min-w-0 flex-1 justify-center">
              {phase === 'playing' ? (
                playerTurn ? (
                  <MoveButtons round={round} onMove={move} disabled={busy || animating} canAfford={canAfford} />
                ) : (
                  <p className="text-sm text-haze">{insurance ? 'Decide on insurance' : 'Dealing…'}</p>
                )
              ) : (
                <ChipRack chips={config.chips} selected={chipIndex} onSelect={(i) => (sfx.unlock(), sfx.chip(), setChipIndex(i))} size={vw < 1100 ? 34 : 40} />
              )}
            </div>
            {phase !== 'playing' && (
              <div className="flex items-center gap-1.5">
                <SmallButton icon={Undo2} label="Undo" onClick={undo} disabled={busy || phase !== 'betting' || !history.length} />
                <SmallButton icon={Eraser} label="Clear" onClick={clearAll} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
                <SmallButton icon={Repeat2} label="Rebet" onClick={rebet} disabled={busy || !lastStakes} />
                <SmallButton icon={() => <span className="text-sm font-black leading-none">×2</span>} label="Double" onClick={doubleStakes} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
              </div>
            )}
            <DealButton onClick={primary} disabled={primaryDisabled} busy={busy && phase !== 'playing'} label={primaryLabel} size={76} />
          </div>
        </div>

        <aside className="hidden flex-col gap-4 lg:flex">
          {/* Laptop/desktop: the controls sit beside the table so the felt gets the full height */}
          <div className="glass gold-frame flex flex-col gap-3 rounded-3xl p-4">
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Balance" value={formatCoins(user.balance)} />
              <Stat label={lastWin ? 'Win' : 'Total bet'} value={formatCoins(lastWin || staked)} highlight={lastWin > 0} align="right" />
            </div>
            {phase === 'playing' ? (
              playerTurn ? (
                <MoveButtons round={round} onMove={move} disabled={busy || animating} canAfford={canAfford} large />
              ) : (
                <p className="grid h-14 place-items-center text-sm text-haze">{insurance ? 'Decide on insurance' : 'Dealing…'}</p>
              )
            ) : (
              <>
                <div className="flex justify-center">
                  <ChipRack chips={config.chips} selected={chipIndex} onSelect={(i) => (sfx.unlock(), sfx.chip(), setChipIndex(i))} size={vw < 1280 ? 34 : 38} />
                </div>
                <div className="flex justify-between gap-1">
                  <SmallButton icon={Undo2} label="Undo" onClick={undo} disabled={busy || phase !== 'betting' || !history.length} />
                  <SmallButton icon={Eraser} label="Clear" onClick={clearAll} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
                  <SmallButton icon={Repeat2} label="Rebet" onClick={rebet} disabled={busy || !lastStakes} />
                  <SmallButton icon={() => <span className="text-sm font-black leading-none">×2</span>} label="Double" onClick={doubleStakes} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
                </div>
              </>
            )}
            <button
              type="button"
              onClick={primary}
              disabled={primaryDisabled}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400)_55%,var(--color-gold-600))] font-display text-base font-black uppercase tracking-wider text-ink-950 shadow-glow-gold transition enabled:hover:brightness-110 disabled:opacity-40"
            >
              {busy && phase !== 'playing' ? <LoaderCircle size={20} className="animate-spin" /> : phase === 'playing' ? 'Hand in play' : primaryLabel}
            </button>
          </div>
          <RecentHands recent={recent} />
          <LiveWinsPanel limit={5} />
        </aside>
      </div>

      <div className="mt-5 lg:hidden">
        <RecentHands recent={recent} />
      </div>

      {/* Phone dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-ink-900/92 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-3 items-end px-1">
          <Stat label="Balance" value={formatCoins(user.balance)} />
          <Stat label="Total bet" value={formatCoins(staked)} align="center" />
          <Stat label="Win" value={formatCoins(lastWin)} highlight={lastWin > 0} align="right" />
        </div>
        {phase === 'playing' ? (
          <div className="mt-2 pb-1">
            {playerTurn ? (
              <MoveButtons round={round} onMove={move} disabled={busy || animating} canAfford={canAfford} large />
            ) : (
              <p className="grid h-14 place-items-center text-sm text-haze">{insurance ? 'Decide on insurance above' : 'Dealing…'}</p>
            )}
          </div>
        ) : (
          <>
            <div className="flex justify-center">
              <ChipRack chips={config.chips} selected={chipIndex} onSelect={(i) => (sfx.unlock(), sfx.chip(), setChipIndex(i))} size={42} />
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <SmallButton icon={Undo2} label="Undo" onClick={undo} disabled={busy || phase !== 'betting' || !history.length} />
              <SmallButton icon={Eraser} label="Clear" onClick={clearAll} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
              <DealButton onClick={primary} disabled={primaryDisabled} busy={busy} label={primaryLabel} size={68} />
              <SmallButton icon={Repeat2} label="Rebet" onClick={rebet} disabled={busy || !lastStakes} />
              <SmallButton icon={() => <span className="text-sm font-black leading-none">×2</span>} label="Double" onClick={doubleStakes} disabled={busy || phase !== 'betting' || !totalOf(stakes)} />
            </div>
          </>
        )}
      </div>

      <RoundResult result={popup} onDone={() => setPopup(null)} fast={turbo} />
      <BlackjackRules open={rulesOpen} onClose={() => setRulesOpen(false)} config={config} />
    </section>
  )
}
