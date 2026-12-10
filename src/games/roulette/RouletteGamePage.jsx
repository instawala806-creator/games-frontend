import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, Eraser, LoaderCircle, Repeat2, Undo2, Volume2, VolumeX, Zap } from 'lucide-react'
import { api, formatCoins } from '../../lib/api'
import { useAuth } from '../../features/auth/useAuth'
import { useRealtime } from '../../features/realtime/realtimeContext'
import LiveWinsPanel, { OnlineBadge } from '../../features/realtime/LiveWinsPanel'
import RouletteWheel from './RouletteWheel'
import RouletteBoard from './RouletteBoard'
import RouletteStats, { NumberPill, ResultsStrip } from './RouletteStats'
import RouletteRules from './RouletteRules'
import Chip from './Chip'
import { BETS, colorOf } from './rules'
import { describeBet, TYPE_LABEL } from './boardLayout'
import RoundResult from '../../design/ui/RoundResult'
import { roundResult } from '../../design/ui/roundOutcome'
import Racetrack from './Racetrack'
import { CALL_BETS, expandCall, expandNeighbours } from './callBets'
import { sfx } from '../slot/sound'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'

const TURBO_KEY = 'ng-rl-turbo'
const CHIP_KEY = 'ng-rl-chip'
/** "17 red · Straight up 17 and 2 more" — what paid, in one line. */
function winningBets(round) {
  const won = round.bets.filter((b) => b.win > 0).sort((a, b) => b.win - a.win)
  if (!won.length) return `${round.number} ${round.color}`
  const first = describeBet(won[0].key).split(' · ')[0]
  const rest = won.length > 1 ? ` +${won.length - 1} more` : ''
  return `${round.number} ${round.color} · ${first}${rest}`
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Phones get the vertical table and a full-screen wheel while it spins.
const mq = typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)') : null
const subscribe = (cb) => {
  mq?.addEventListener('change', cb)
  return () => mq?.removeEventListener('change', cb)
}
const useIsPhone = () => useSyncExternalStore(subscribe, () => !!mq?.matches, () => false)
const mqTablet = typeof window !== 'undefined' ? window.matchMedia('(max-width: 1100px)') : null
const subscribeTablet = (cb) => {
  mqTablet?.addEventListener('change', cb)
  return () => mqTablet?.removeEventListener('change', cb)
}
const useIsNarrow = () => useSyncExternalStore(subscribeTablet, () => !!mqTablet?.matches, () => false)

async function requestSpin(body) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api('/games/roulette/spin', { method: 'POST', body })
    } catch (err) {
      const retryable = err.code === 'SPIN_IN_PROGRESS' || err.code === 'NETWORK'
      if (!retryable || attempt >= 2) throw err
      await sleep(400 * (attempt + 1))
    }
  }
}

const totalOf = (bets) => [...bets.values()].reduce((s, v) => s + v, 0)

function Stat({ label, value, highlight, align }) {
  return (
    <div className={cn('min-w-0', align === 'center' && 'text-center', align === 'right' && 'text-right')}>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-haze sm:text-[11px]">{label}</p>
      <p className={cn('truncate font-display text-lg font-semibold tabular-nums sm:text-xl', highlight ? 'text-gold-200' : 'text-white')}>{value}</p>
    </div>
  )
}

function ActionButton({ icon: Icon, label, onClick, disabled, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-35',
        active ? 'border-gold-300 bg-gold-300/20 text-gold-100' : 'border-white/20 bg-white/10 text-white hover:bg-white/15',
      )}
    >
      <Icon size={18} />
      {label}
    </button>
  )
}

const DoubleIcon = () => <span className="text-base font-black leading-none">×2</span>

function SpinButton({ onClick, disabled, busy, small }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Spin"
      className={cn(
        'grid shrink-0 place-items-center rounded-full text-ink-950 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-55',
        small ? 'h-[72px] w-[72px] text-base' : 'h-[84px] w-[84px] text-lg',
        'bg-[radial-gradient(circle_at_35%_30%,var(--color-gold-100),var(--color-gold-300)_40%,var(--color-gold-600))]',
        'shadow-[0_0_0_4px_rgb(255_255_255/0.45),0_0_28px_rgb(217_184_115/0.6)] hover:brightness-110',
      )}
    >
      {busy ? <LoaderCircle size={26} className="animate-spin" /> : <span className="font-display font-black tracking-wider">SPIN</span>}
    </button>
  )
}

function ChipRack({ chips, selected, onSelect, size = 46 }) {
  return (
    <div className={cn('flex items-center overflow-x-auto px-1 py-2 [scrollbar-width:none]', size < 36 ? 'gap-1.5' : 'gap-2')} role="radiogroup" aria-label="Chip value">
      {chips.map((c, i) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={selected === i}
          aria-label={`${formatCoins(c)} coin chip`}
          onClick={() => onSelect(i)}
          className={cn('rounded-full transition-transform', selected === i ? '-translate-y-1' : 'opacity-80 hover:opacity-100')}
        >
          <Chip value={c} size={size} selected={selected === i} />
        </button>
      ))}
    </div>
  )
}

export default function RouletteGamePage() {
  const { user, setBalance } = useAuth()
  const { holdBalance } = useRealtime()
  const isPhone = useIsPhone()
  const isNarrow = useIsNarrow()
  const [config, setConfig] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [recent, setRecent] = useState([])
  const [bets, setBets] = useState(() => new Map())
  const [undoStack, setUndoStack] = useState([])
  const [lastBets, setLastBets] = useState(null)
  const [chipIndex, setChipIndex] = useState(() => Number(localStorage.getItem(CHIP_KEY) ?? 0))
  const [phase, setPhaseState] = useState('betting') // betting | spinning | result
  const [result, setResult] = useState(null) // { number, color, win, stake, bets }
  const [popup, setPopup] = useState(null) // the win/loss card over the table
  const [message, setMessage] = useState(null)
  const [turbo, setTurbo] = useState(() => localStorage.getItem(TURBO_KEY) === '1')
  const [muted, setMuted] = useState(sfx.muted)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [overlay, setOverlay] = useState(false)
  const [hoverKey, setHoverKey] = useState(null)
  const [view, setView] = useState('table') // table | track
  const [neighbours, setNeighbours] = useState(2)

  const wheelRef = useRef(null)
  const phaseRef = useRef('betting')
  const betsRef = useRef(bets)
  const lastBetsRef = useRef(lastBets)
  const balanceRef = useRef(user.balance)
  useLayoutEffect(() => {
    betsRef.current = bets
    lastBetsRef.current = lastBets
    balanceRef.current = user.balance
  })
  const setPhase = (p) => {
    phaseRef.current = p
    setPhaseState(p)
  }

  useEffect(() => {
    let alive = true
    Promise.all([api('/games/roulette/config'), api('/games/roulette/session')])
      .then(([{ config }, session]) => {
        if (!alive) return
        if (!config.enabled) throw new Error('Velvet Wheel is closed right now. Please check back soon.')
        setConfig(config)
        setRecent(session.recent)
        setBalance(session.balance)
        setChipIndex((i) => Math.min(Math.max(0, i), config.chips.length - 1))
      })
      .catch((err) => alive && setLoadError(err.message))
    return () => {
      alive = false
    }
  }, [setBalance])

  useEffect(() => localStorage.setItem(TURBO_KEY, turbo ? '1' : '0'), [turbo])
  useEffect(() => localStorage.setItem(CHIP_KEY, String(chipIndex)), [chipIndex])
  useEffect(() => () => holdBalance(false), [holdBalance])

  const total = useMemo(() => totalOf(bets), [bets])
  const coveredNumbers = useMemo(() => new Set([...bets.keys()].flatMap((k) => BETS.get(k).numbers)), [bets])
  const chip = config?.chips[chipIndex] ?? 0
  const locked = phase === 'spinning'

  // Apply a new bet map immediately (ref first, so rapid taps build on it).
  const commit = (next, prev) => {
    betsRef.current = next
    setBets(next)
    setUndoStack((u) => [...u, prev])
  }

  const flash = (text, tone = 'error') => setMessage({ text, tone, at: Date.now() })

  // Starting a new round of betting clears the last result from the table.
  const beginBetting = () => {
    if (phaseRef.current === 'result') {
      setPhase('betting')
      betsRef.current = new Map()
      setBets(betsRef.current)
      setResult(null)
      setUndoStack([])
    }
    return betsRef.current
  }

  /** Checks a whole new bet map against limits and balance. Returns an error message or null. */
  const checkBets = (next) => {
    const t = totalOf(next)
    if (t > config.maxTotalBet) return `Table limit is ${formatCoins(config.maxTotalBet)} per spin.`
    if (t > balanceRef.current) return 'Not enough coins for that bet.'
    if (next.size > config.maxPositions) return `You can cover at most ${config.maxPositions} spots.`
    for (const [key, amount] of next) {
      const type = BETS.get(key).type
      if (amount > config.maxBet[type]) return `${TYPE_LABEL[type]} limit is ${formatCoins(config.maxBet[type])}.`
    }
    return null
  }

  const placeBet = useCallback(
    (key) => {
      if (!config || phaseRef.current === 'spinning') return
      sfx.unlock()
      const current = beginBetting()
      const type = BETS.get(key).type
      const have = current.get(key) ?? 0
      // Fill up to the spot limit rather than refusing outright.
      const add = Math.min(chip, config.maxBet[type] - have)
      if (add < config.minChip) return flash(`${TYPE_LABEL[type]} limit is ${formatCoins(config.maxBet[type])}.`)
      const next = new Map(current)
      next.set(key, have + add)
      const err = checkBets(next)
      if (err) return flash(err)
      sfx.chip()
      setMessage(null)
      commit(next, current)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, chip],
  )

  /** Adds a bundle of bets as one action (one Undo removes it all). */
  const placeMany = (items, label) => {
    if (!config || phaseRef.current === 'spinning') return
    sfx.unlock()
    const current = beginBetting()
    const next = new Map(current)
    for (const { key, amount } of items) next.set(key, (next.get(key) ?? 0) + amount)
    const err = checkBets(next)
    if (err) return flash(err)
    sfx.chip()
    commit(next, current)
    flash(`${label}: ${items.length} bets, ${formatCoins(items.reduce((t, b) => t + b.amount, 0))} coins placed`, 'info')
  }
  const placeCall = (id) => placeMany(expandCall(id, chip), CALL_BETS[id].name)
  const placeNeighbours = (n) => placeMany(expandNeighbours(n, neighbours, chip), `${n} ±${neighbours}`)

  const clearSpot = useCallback(
    (key) => {
      if (phaseRef.current !== 'betting' || !betsRef.current.has(key)) return
      const next = new Map(betsRef.current)
      next.delete(key)
      commit(next, betsRef.current)
    },
    [],
  )

  const undo = () => {
    if (!undoStack.length || phase !== 'betting') return
    sfx.click()
    betsRef.current = undoStack[undoStack.length - 1]
    setBets(betsRef.current)
    setUndoStack((u) => u.slice(0, -1))
  }
  const clearAll = () => {
    if (!bets.size || phase !== 'betting') return
    sfx.click()
    commit(new Map(), bets)
  }
  const double = () => {
    if (!config || locked) return
    const current = beginBetting()
    if (!current.size) return
    const next = new Map([...current].map(([k, v]) => [k, v * 2]))
    const err = checkBets(next)
    if (err) return flash(err)
    sfx.chip()
    commit(next, current)
  }
  const rebet = () => {
    if (!config || locked || !lastBets) return
    const current = beginBetting()
    const next = new Map(current)
    for (const [k, v] of lastBets) next.set(k, (next.get(k) ?? 0) + v)
    const err = checkBets(next)
    if (err) return flash(err)
    sfx.chip()
    commit(next, current)
  }

  const spin = useCallback(async () => {
    if (!config || phaseRef.current === 'spinning') return
    // After a result, Spin repeats the last bets (the usual "rebet & spin").
    const placed = phaseRef.current === 'result' ? (lastBetsRef.current ?? new Map()) : betsRef.current
    const stake = totalOf(placed)
    if (!stake) return flash('Place a bet first: pick a chip and tap the table.', 'info')
    if (stake < config.minTotalBet) return flash(`Minimum total bet is ${formatCoins(config.minTotalBet)}.`)
    const err = checkBets(placed)
    if (err) return flash(err)

    sfx.unlock()
    setMessage(null)
    betsRef.current = placed
    setBets(placed)
    setResult(null)
    setPopup(null)
    setPhase('spinning')
    setOverlay(isPhone)
    holdBalance(true)
    const before = balanceRef.current
    setBalance(before - stake)

    let res
    try {
      res = await requestSpin({ bets: [...placed].map(([key, amount]) => ({ key, amount })), requestId: crypto.randomUUID() })
    } catch (err) {
      holdBalance(false)
      setOverlay(false)
      flash(err.message)
      api('/games/roulette/session')
        .then((s) => setBalance(s.balance))
        .catch(() => setBalance(before))
      setPhase('betting')
      return
    }

    const { round } = res
    await wheelRef.current.spinTo(round.number, { duration: turbo ? 2800 : 6500 })
    setResult({ number: round.number, color: round.color, win: round.win, stake: round.stake, bets: round.bets })
    setPopup(
      roundResult({
        id: round.id ?? `${Date.now()}`,
        stake: round.stake,
        paid: round.win,
        detail: round.win > 0 ? winningBets(round) : `${round.number} ${round.color}`,
      }),
    )
    setRecent((r) => [round.number, ...r].slice(0, 100))
    setBalance(res.balance)
    holdBalance(false)
    setLastBets(placed)
    setUndoStack([])
    setPhase('result')
    if (round.win > 0) {
      if (round.win >= round.stake * 5) sfx.bigWin()
      else sfx.win(Math.min(3, Math.ceil(round.win / round.stake)))
    } else sfx.lose()
    if (isPhone) {
      await sleep(turbo ? 1100 : 1800)
      setOverlay(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, isPhone, turbo, holdBalance, setBalance])

  // Space = spin, Z = undo
  useEffect(() => {
    const onKey = (e) => {
      if (rulesOpen || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(document.activeElement?.tagName)) return
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        spin()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Auto-hide info messages.
  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 3500)
    return () => clearTimeout(t)
  }, [message])

  const toggleSound = () => {
    sfx.unlock()
    sfx.setMuted(!muted)
    setMuted(!muted)
  }

  if (loadError) {
    return (
      <section className="mx-auto max-w-xl px-5 py-20 text-center">
        <h1 className="font-display text-3xl text-gold-100">Can't open the game</h1>
        <p className="mt-3 text-haze">{loadError}</p>
        <Button to="/lobby" className="mt-8">
          Back to the Lobby
        </Button>
      </section>
    )
  }
  if (!config) {
    return (
      <div className="grid min-h-[60vh] place-items-center" role="status">
        <span className="flex items-center gap-2 text-sm font-semibold text-white">
          <LoaderCircle size={18} className="animate-spin" /> Opening the table…
        </span>
      </div>
    )
  }

  const shownBets = phase === 'result' ? new Map(result.bets.filter((b) => b.win > 0).map((b) => [b.key, b.amount])) : bets
  const canSpin = phase === 'betting' ? total > 0 : phase === 'result' && !!lastBets
  const lastWin = phase === 'result' ? result.win : 0

  const resultCard = result && (
    <motion.div
      key={`${recent.length}`}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex items-center gap-3"
      role="status"
      aria-live="polite"
    >
      <NumberPill n={result.number} size="lg" className="h-11 w-11 shrink-0 text-xl" />
      <div className="min-w-0">
        <p className="truncate font-display text-base font-bold uppercase tracking-wide text-white">
          {result.number} {colorOf(result.number)}
        </p>
        <p className={cn('truncate text-xs font-semibold', result.win > 0 ? 'text-gold-200' : 'text-haze')}>
          {result.win > 0 ? `You won ${formatCoins(result.win)}` : `No win · bet ${formatCoins(result.stake)}`}
        </p>
      </div>
    </motion.div>
  )

  const controlsDisabled = phase === 'spinning'

  return (
    <section className="mx-auto max-w-7xl px-3 pb-[calc(13rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 md:pb-6 md:pt-3">
      {/* Top bar */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <Link to="/lobby" className="inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-white/85 hover:text-white">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Lobby</span>
        </Link>
        <div className="flex min-w-0 flex-col items-center">
          <h1 className="truncate font-display text-lg font-semibold sm:text-xl">
            <span className="text-gold-shimmer">Velvet Wheel</span>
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
            title="Turbo: faster spins"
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
          {/* Wheel and status on the left, betting area on the right (stacked on phones) */}
          <div className="grid gap-3 lg:grid-cols-[clamp(170px,calc(100dvh-420px),250px)_minmax(0,1fr)] lg:items-start lg:gap-5">
            <div className="grid grid-cols-[minmax(0,46%)_minmax(0,1fr)] items-center gap-3 md:grid-cols-[220px_minmax(0,1fr)] md:gap-5 lg:flex lg:flex-col lg:items-stretch">
              <div
                className={cn(
                  overlay && 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-ink-950/85 px-6 backdrop-blur-md',
                )}
              >
                <div className={cn(overlay ? 'w-[min(88vw,420px)]' : 'w-full')}>
                  <RouletteWheel ref={wheelRef} initialNumber={recent[0] ?? null} className="drop-shadow-[0_14px_30px_rgb(4_14_10/0.6)]" />
                </div>
                {overlay && (
                  <div className="min-h-16">
                    {phase === 'spinning' ? (
                      <p className="font-display text-xl font-semibold tracking-wide text-white">No more bets</p>
                    ) : (
                      resultCard
                    )}
                  </div>
                )}
              </div>

              <div className="glass flex min-w-0 flex-col gap-2.5 rounded-2xl p-3">
                <div className="flex min-h-11 items-center">
                  {phase === 'spinning' ? (
                    <p className="flex items-center gap-2 font-display text-base font-semibold text-white">
                      <span className="h-2.5 w-2.5 animate-ping rounded-full bg-gold-300" /> No more bets
                    </p>
                  ) : result ? (
                    resultCard
                  ) : (
                    <p className="font-display text-base font-semibold text-white">Place your bets</p>
                  )}
                </div>
                <ResultsStrip recent={recent} limit={isPhone ? 10 : 14} className="flex-wrap" />
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="grid grid-cols-2 rounded-xl border border-white/15 bg-white/5 p-0.5 text-xs font-bold" role="tablist" aria-label="Betting view">
                  {[
                    ['table', 'Table'],
                    ['track', 'Racetrack'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={view === id}
                      onClick={() => setView(id)}
                      className={cn('rounded-lg px-3 py-1.5 transition-colors', view === id ? 'bg-gold-300 text-ink-950' : 'text-white/80 hover:text-white')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-semibold text-haze">
                  Limits {formatCoins(config.minTotalBet)}–{formatCoins(config.maxTotalBet)}
                </span>
              </div>
              <div className={cn(isPhone && 'mx-auto max-w-sm')}>
                {view === 'track' ? (
                  <Racetrack
                    onCall={placeCall}
                    onNeighbours={placeNeighbours}
                    covered={coveredNumbers}
                    disabled={phase === 'spinning'}
                    neighbours={neighbours}
                    setNeighbours={setNeighbours}
                    vertical={isPhone}
                  />
                ) : (
                  <RouletteBoard
                    bets={shownBets}
                    onBet={placeBet}
                    onClear={clearSpot}
                    vertical={isPhone}
                    disabled={phase === 'spinning'}
                    result={phase === 'result' ? result : null}
                    resultBets={phase === 'result' ? result.bets : null}
                    chipSize={isPhone ? 28 : 30}
                    onHover={setHoverKey}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="mt-1.5 min-h-6 text-center text-sm" role="status" aria-live="polite">
            <AnimatePresence mode="wait">
              {message ? (
                <motion.p key={message.at} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('font-semibold', message.tone === 'error' ? 'text-pink-200' : 'text-white')}>
                  {message.text}
                </motion.p>
              ) : hoverKey && phase !== 'spinning' ? (
                <p className="hidden font-semibold text-white md:block">{describeBet(hoverKey)}</p>
              ) : (
                <p className="hidden text-haze md:block">
                  Click to place a chip · right-click to remove a spot · Space to spin
                  {phase === 'result' && lastBets ? ' with the same bets' : ''}
                </p>
              )}
            </AnimatePresence>
          </div>

          {/* Desktop controls */}
          <div className="glass gold-frame mt-1 hidden items-center gap-3 rounded-3xl px-4 py-2.5 md:flex lg:gap-4 lg:px-5">
            <div className="flex w-28 shrink-0 flex-col gap-1 lg:w-32">
              <Stat label="Balance" value={formatCoins(user.balance)} />
              <Stat
                label={phase === 'result' ? 'Win' : 'Total bet'}
                value={formatCoins(phase === 'result' ? lastWin : total)}
                highlight={phase === 'result' && lastWin > 0}
              />
            </div>
            <div className="flex min-w-0 flex-1 justify-center">
              <ChipRack chips={config.chips} selected={chipIndex} onSelect={(i) => (sfx.unlock(), sfx.chip(), setChipIndex(i))} size={isNarrow ? 31 : 40} />
            </div>
            <div className="flex items-center gap-1.5">
              <ActionButton icon={Undo2} label="Undo" onClick={undo} disabled={controlsDisabled || phase !== 'betting' || !undoStack.length} />
              <ActionButton icon={Eraser} label="Clear" onClick={clearAll} disabled={controlsDisabled || phase !== 'betting' || !bets.size} />
              <ActionButton icon={Repeat2} label="Rebet" onClick={rebet} disabled={controlsDisabled || !lastBets} />
              <ActionButton icon={DoubleIcon} label="Double" onClick={double} disabled={controlsDisabled || (phase === 'betting' ? !bets.size : true)} />
            </div>
            <SpinButton onClick={spin} disabled={!canSpin} busy={phase === 'spinning'} />
          </div>
        </div>

        <aside className="flex flex-col gap-4">
          <RouletteStats recent={recent} />
          <LiveWinsPanel limit={5} />
        </aside>
      </div>

      {/* Phone dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-ink-900/92 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-3 items-end px-1">
          <Stat label="Balance" value={formatCoins(user.balance)} />
          <Stat label="Total bet" value={formatCoins(phase === 'result' ? result.stake : total)} align="center" />
          <Stat label="Win" value={formatCoins(lastWin)} highlight={lastWin > 0} align="right" />
        </div>
        <ChipRack chips={config.chips} selected={chipIndex} onSelect={(i) => (sfx.unlock(), sfx.chip(), setChipIndex(i))} size={42} />
        <div className="flex items-center justify-between">
          <ActionButton icon={Undo2} label="Undo" onClick={undo} disabled={controlsDisabled || phase !== 'betting' || !undoStack.length} />
          <ActionButton icon={Eraser} label="Clear" onClick={clearAll} disabled={controlsDisabled || phase !== 'betting' || !bets.size} />
          <SpinButton small onClick={spin} disabled={!canSpin} busy={phase === 'spinning'} />
          <ActionButton icon={Repeat2} label="Rebet" onClick={rebet} disabled={controlsDisabled || !lastBets} />
          <ActionButton icon={DoubleIcon} label="Double" onClick={double} disabled={controlsDisabled || phase !== 'betting' || !bets.size} />
        </div>
      </div>

      <RoundResult result={popup} onDone={() => setPopup(null)} fast={turbo} />
      <RouletteRules open={rulesOpen} onClose={() => setRulesOpen(false)} config={config} />
    </section>
  )
}
