import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, BookOpen, Coins, LoaderCircle, Minus, Plus, Repeat, Sparkles, Square, Volume2, VolumeX, Zap } from 'lucide-react'
import { api, formatCoins } from '../../lib/api'
import { useAuth } from '../../features/auth/useAuth'
import { useRealtime } from '../../features/realtime/realtimeContext'
import LiveWinsPanel, { OnlineBadge } from '../../features/realtime/LiveWinsPanel'
import { createSlotGame, GAME_ASPECT } from './createSlotGame'
import { REELS, ROWS } from './SlotScene'
import { sfx } from './sound'
import PaytableDialog from './PaytableDialog'
import AutoplaySheet from './AutoplaySheet'
import RecentSpins from './RecentSpins'
import Button from '../../design/ui/Button'
import RoundResult from '../../design/ui/RoundResult'
import { roundResult } from '../../design/ui/roundOutcome'
import { cn } from '../../design/ui/cn'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const TURBO_KEY = 'ng-turbo'

/** One short line saying what paid, for the result popup. */
function spinDetail(round) {
  const best = [...round.lineWins].sort((a, b) => b.payout - a.payout)[0]
  const parts = []
  if (best) {
    parts.push(`${best.count} × ${best.symbol.replace(/[-_]/g, ' ')}`)
    if (round.lineWins.length > 1) parts.push(`+${round.lineWins.length - 1} more line${round.lineWins.length > 2 ? 's' : ''}`)
  }
  if (round.scatter?.payout > 0) parts.push(`${round.scatter.count} × scatter`)
  return parts.join(' · ')
}

// Same requestId on every retry, so the server never charges twice.
async function requestSpin(body) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api('/games/slot/spin', { method: 'POST', body })
    } catch (err) {
      const retryable = err.code === 'SPIN_IN_PROGRESS' || err.code === 'NETWORK'
      if (!retryable || attempt >= 2) throw err
      await sleep(400 * (attempt + 1))
    }
  }
}

// Decorative starting reels for a first visit: no scatters, no wild on reel 1.
function randomGrid(config) {
  const pool = config.symbols.filter((s) => s !== config.scatter.symbol)
  const pick = (reel) => {
    const options = reel === 0 ? pool.filter((s) => s !== config.wild) : pool
    return options[Math.floor(Math.random() * options.length)]
  }
  return Array.from({ length: ROWS }, () => Array.from({ length: REELS }, (_, reel) => pick(reel)))
}

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------
function Stat({ label, value, highlight, align = 'left' }) {
  return (
    <div className={cn('min-w-0', align === 'center' && 'text-center', align === 'right' && 'text-right')}>
      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-haze sm:text-[11px]">{label}</p>
      <p
        className={cn(
          'truncate font-display text-lg font-semibold tabular-nums sm:text-xl',
          highlight ? 'text-gold-200' : 'text-white',
        )}
      >
        {value}
      </p>
    </div>
  )
}

function ToggleButton({ icon: Icon, label, active, onClick, disabled, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title ?? label}
      className={cn(
        'flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border text-[10px] font-bold uppercase tracking-wide transition-colors disabled:opacity-40',
        active ? 'border-gold-300 bg-gold-300/20 text-gold-100' : 'border-white/20 bg-white/10 text-white hover:bg-white/15',
      )}
    >
      <Icon size={18} />
      {label}
    </button>
  )
}

function RoundButton({ onClick, disabled, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 active:scale-95 disabled:opacity-35"
    >
      {children}
    </button>
  )
}

function SpinButton({ mode, onClick, disabled, autoLeft, freeLeft, size = 'lg' }) {
  const big = size === 'lg'
  const content = {
    spin: <span className="font-display font-black tracking-wider">SPIN</span>,
    stop: (
      <span className="flex flex-col items-center leading-none">
        <Square size={big ? 20 : 18} fill="currentColor" />
        <span className="mt-1 text-[10px] font-bold tracking-wider">STOP</span>
      </span>
    ),
    auto: (
      <span className="flex flex-col items-center leading-none">
        <span className="font-display text-xl font-black tabular-nums">{autoLeft}</span>
        <span className="mt-1 text-[10px] font-bold tracking-wider">STOP AUTO</span>
      </span>
    ),
    free: (
      <span className="flex flex-col items-center leading-none">
        <span className="font-display text-xl font-black tabular-nums">{freeLeft}</span>
        <span className="mt-1 text-[10px] font-bold tracking-wider">FREE</span>
      </span>
    ),
    busy: <LoaderCircle size={28} className="animate-spin" />,
  }[mode]
  const aria = { spin: 'Spin', stop: 'Stop reels now', auto: 'Stop autoplay', free: 'Free spins playing', busy: 'Round in progress' }[mode]
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={aria}
      className={cn(
        'relative grid shrink-0 place-items-center rounded-full text-ink-950 transition',
        big ? 'h-[88px] w-[88px] text-lg' : 'h-[76px] w-[76px] text-base',
        mode === 'auto'
          ? 'bg-[radial-gradient(circle_at_35%_30%,#ffd1e8,var(--color-ruby)_55%,#a1135f)] text-white'
          : mode === 'free'
            ? 'bg-[radial-gradient(circle_at_35%_30%,#e8fdff,var(--color-teal)_55%,#1b6f9e)]'
            : 'bg-[radial-gradient(circle_at_35%_30%,var(--color-gold-100),var(--color-gold-300)_40%,var(--color-gold-600))]',
        'shadow-[0_0_0_4px_rgb(255_255_255/0.45),0_0_28px_rgb(217_184_115/0.6)] hover:brightness-110 active:scale-95',
        'disabled:cursor-not-allowed disabled:opacity-55',
      )}
    >
      {content}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function SlotGamePage() {
  const { user, setBalance } = useAuth()
  const { holdBalance } = useRealtime()
  const [config, setConfig] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [betIndex, setBetIndex] = useState(0)
  const [phase, setPhaseState] = useState('idle') // idle | spinning | presenting
  const [lastWin, setLastWin] = useState(0)
  const [free, setFree] = useState({ remaining: 0, bet: 0, sessionWin: 0 })
  const [auto, setAutoState] = useState(null) // { remaining, startBalance, settings }
  const [message, setMessage] = useState(null)
  const [history, setHistory] = useState([])
  const [muted, setMuted] = useState(sfx.muted)
  const [turbo, setTurbo] = useState(() => localStorage.getItem(TURBO_KEY) === '1')
  const [paytableOpen, setPaytableOpen] = useState(false)
  const [autoOpen, setAutoOpen] = useState(false)
  const [engine, setEngine] = useState(null)
  const [result, setResult] = useState(null) // the popup: what the last spin paid

  const hostRef = useRef(null)
  const gridRef = useRef(null)
  const phaseRef = useRef('idle')
  const autoRef = useRef(null)
  const balanceRef = useRef(user.balance)
  const freeRef = useRef(free)
  const betRef = useRef(0)

  const bet = config ? config.bets[betIndex] : 0
  const inFreeSpins = free.remaining > 0
  const canAfford = inFreeSpins || user.balance >= bet

  // Keep refs in step with state for the async round flow.
  useLayoutEffect(() => {
    balanceRef.current = user.balance
    freeRef.current = free
    betRef.current = bet
  })

  const setPhase = (p) => {
    phaseRef.current = p
    setPhaseState(p)
  }
  const setAuto = (a) => {
    autoRef.current = typeof a === 'function' ? a(autoRef.current) : a
    setAutoState(autoRef.current)
  }
  const stopAuto = useCallback((text) => {
    if (!autoRef.current) return
    autoRef.current = null
    setAutoState(null)
    if (text) setMessage({ tone: 'info', text })
  }, [])

  // 1. Load rules, any unfinished free spins, and recent rounds.
  useEffect(() => {
    let alive = true
    Promise.all([api('/games/slot/config'), api('/games/slot/session'), api('/history?gameId=slot&limit=10')])
      .then(([{ config }, session, hist]) => {
        if (!alive) return
        if (!config.enabled) throw new Error('Starlit Sevens is closed right now. Please check back soon.')
        gridRef.current = hist.rounds[0]?.grid ?? randomGrid(config)
        setConfig(config)
        setBalance(session.balance)
        setFree(session.freeSpins)
        setHistory(hist.rounds)
        // Default to the largest bet that is at most 1% of the balance.
        const affordable = config.bets.filter((b) => b <= Math.max(session.balance / 100, config.bets[0]))
        setBetIndex(Math.max(0, affordable.length - 1))
      })
      .catch((err) => alive && setLoadError(err.message))
    return () => {
      alive = false
    }
  }, [setBalance])

  // 2. Boot Phaser once the config is known (fonts first, so canvas text uses them).
  useEffect(() => {
    if (!config || !hostRef.current) return
    let cancelled = false
    let game = null
    Promise.all([document.fonts.load('900 64px "Cinzel Variable"'), document.fonts.load('800 32px "Manrope Variable"')])
      .catch(() => {})
      .then(() => {
        if (cancelled) return
        game = createSlotGame(hostRef.current, {
          symbols: config.symbols,
          paylines: config.paylines,
          scatterSymbol: config.scatter.symbol,
          initialGrid: gridRef.current,
        })
        game.ready.then((api) => !cancelled && setEngine(api))
      })
    return () => {
      cancelled = true
      setEngine(null)
      game?.destroy()
    }
  }, [config])

  useEffect(() => {
    engine?.setTurbo(turbo)
    localStorage.setItem(TURBO_KEY, turbo ? '1' : '0')
  }, [engine, turbo])

  // Never leave live balance updates paused when leaving the page.
  useEffect(() => () => holdBalance(false), [holdBalance])

  // 3. One round: request → land reels → present → settle.
  const spin = useCallback(
    async ({ fromAuto = false } = {}) => {
      if (phaseRef.current !== 'idle' || !engine || !config) return
      const isFree = freeRef.current.remaining > 0
      const stake = betRef.current
      if (!isFree && balanceRef.current < stake) {
        setMessage({ tone: 'error', text: 'Not enough coins for this bet. Choose a smaller bet.' })
        stopAuto()
        return
      }
      if (fromAuto && !isFree) setAuto((a) => a && { ...a, remaining: a.remaining - 1 })

      setResult(null)
      setPhase('spinning')
      setMessage(null)
      setLastWin(0)
      sfx.unlock()
      holdBalance(true)
      const before = balanceRef.current
      setBalance(before - (isFree ? 0 : stake)) // the stake leaves straight away
      engine.startSpin()

      let res
      try {
        res = await requestSpin({ bet: stake, requestId: crypto.randomUUID() })
      } catch (err) {
        await engine.stop(gridRef.current)
        setMessage({ tone: 'error', text: err.message })
        stopAuto()
        holdBalance(false)
        api('/games/slot/session')
          .then((s) => {
            setBalance(s.balance)
            setFree(s.freeSpins)
          })
          .catch(() => setBalance(before))
        setPhase('idle')
        return
      }

      const { round, freeSpins } = res
      await engine.stop(round.grid)
      gridRef.current = round.grid
      setPhase('presenting')
      if (round.win > 0) {
        setLastWin(round.win)
        await engine.present(round, round.stake)
      }
      setBalance(res.balance)
      holdBalance(false)
      setResult(
        roundResult({
          id: round.id,
          stake: round.isFreeSpin ? 0 : round.stake, // free spins cost nothing, so nothing is lost
          paid: round.win,
          detail: round.win > 0 ? spinDetail(round) : round.isFreeSpin ? 'Free spin — nothing staked' : '',
          label: round.isFreeSpin && !round.win ? 'No win' : undefined,
        }),
      )
      setHistory((h) =>
        [{ id: round.id, stake: round.stake, win: round.win, isFreeSpin: round.isFreeSpin, createdAt: round.createdAt }, ...h].slice(0, 10),
      )
      setFree({ remaining: freeSpins.remaining, bet: freeSpins.bet, sessionWin: freeSpins.sessionWin })

      if (freeSpins.awarded > 0) {
        sfx.freeSpins()
        await engine.banner(
          `${freeSpins.awarded} FREE SPINS`,
          round.isFreeSpin ? 'Extra spins added!' : `Every win ×${config.freeSpins.winMultiplier}`,
        )
      }
      if (freeSpins.sessionEnded) {
        await engine.banner('FREE SPINS OVER', `You won ${formatCoins(freeSpins.sessionWin)} coins`)
      }

      // Autoplay stop rules.
      const a = autoRef.current
      if (a) {
        if (a.settings.winStop && round.win >= a.settings.winStop) stopAuto(`Autoplay stopped: you won ${formatCoins(round.win)}!`)
        else if (a.settings.lossStop && res.balance <= a.startBalance - a.settings.lossStop) stopAuto('Autoplay stopped: loss limit reached.')
        else if (a.settings.stopOnFree && freeSpins.awarded > 0 && !round.isFreeSpin) stopAuto('Autoplay stopped: free spins won!')
        else if (a.remaining <= 0 && freeSpins.remaining === 0) stopAuto('Autoplay finished.')
      }
      setPhase('idle')
    },
    [engine, config, setBalance, holdBalance, stopAuto],
  )

  // Free spins play themselves; autoplay continues after them.
  useEffect(() => {
    if (!engine || phase !== 'idle') return
    if (free.remaining > 0) {
      const t = setTimeout(() => spin(), turbo ? 400 : 900)
      return () => clearTimeout(t)
    }
    if (auto && auto.remaining > 0) {
      const t = setTimeout(() => spin({ fromAuto: true }), turbo ? 150 : 450)
      return () => clearTimeout(t)
    }
  }, [engine, phase, free.remaining, auto, spin, turbo])

  // Main button: spin, stop the reels now, or stop autoplay.
  const primaryAction = useCallback(() => {
    sfx.unlock()
    if (autoRef.current) return stopAuto('Autoplay stopped.')
    if (phaseRef.current === 'spinning') return engine?.quickStop()
    if (phaseRef.current === 'idle' && !freeRef.current.remaining) spin()
  }, [engine, spin, stopAuto])

  // Space bar = main button (unless typing or a dialog is open).
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'Space' || e.repeat || paytableOpen || autoOpen) return
      const tag = document.activeElement?.tagName
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return
      e.preventDefault()
      primaryAction()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [primaryAction, paytableOpen, autoOpen])

  const changeBet = (dir) => {
    sfx.unlock()
    sfx.click()
    setBetIndex((i) => Math.min(config.bets.length - 1, Math.max(0, i + dir)))
  }
  const maxBet = () => {
    sfx.unlock()
    sfx.click()
    const affordable = config.bets.filter((b) => b <= user.balance)
    setBetIndex(Math.max(0, (affordable.length || 1) - 1))
  }
  const toggleSound = () => {
    sfx.unlock()
    sfx.setMuted(!muted)
    setMuted(!muted)
  }
  const startAuto = (settings) => {
    sfx.unlock()
    setMessage(null)
    setAuto({ remaining: settings.count, startBalance: user.balance, settings })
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

  const busy = phase !== 'idle'
  const spinMode = auto ? 'auto' : phase === 'spinning' ? 'stop' : inFreeSpins ? 'free' : phase === 'presenting' ? 'busy' : 'spin'
  const spinDisabled = !engine || (spinMode === 'spin' && !canAfford) || spinMode === 'busy' || spinMode === 'free'
  const betLocked = busy || inFreeSpins || !!auto
  const shownBet = inFreeSpins ? free.bet : bet
  const autoLeft = auto ? auto.remaining : 0

  return (
    <section className="mx-auto max-w-7xl px-3 pb-[calc(11rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 md:pb-10 md:pt-5">
      {/* Game top bar */}
      <div className="mb-2 flex items-center justify-between gap-2 md:mb-3">
        <Link to="/lobby" className="inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-white/85 hover:text-white">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Lobby</span>
        </Link>
        <div className="flex min-w-0 flex-col items-center">
          <h1 className="truncate font-display text-lg font-semibold sm:text-2xl">
            <span className="text-gold-shimmer">Starlit Sevens</span>
          </h1>
          <OnlineBadge className="md:hidden" />
        </div>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={() => setPaytableOpen(true)}
            disabled={!config}
            className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10 disabled:opacity-40"
            aria-label="Paytable and rules"
            title="Paytable and rules"
          >
            <BookOpen size={20} />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="grid h-10 w-10 place-items-center rounded-full text-white hover:bg-white/10"
            aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
            aria-pressed={!muted}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Stage: reels + desktop controls share one width */}
        <div
          className="mx-auto w-full"
          style={{ maxWidth: `min(100%, max(560px, calc((100dvh - 300px) * ${GAME_ASPECT})))` }}
        >
          <AnimatePresence>
            {inFreeSpins && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div
                  role="status"
                  className="mb-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-0.5 rounded-2xl border border-teal/60 bg-[linear-gradient(90deg,rgb(76_160_158/0.25),rgb(192_74_91/0.25))] px-4 py-2 text-center"
                >
                  <span className="flex items-center gap-2 font-display font-bold text-white">
                    <Sparkles size={16} className="text-teal" /> FREE SPINS · {free.remaining} left
                  </span>
                  <span className="text-xs font-semibold text-white/90 sm:text-sm">
                    Bet {formatCoins(free.bet)} · wins ×{config?.freeSpins.winMultiplier} · won {formatCoins(free.sessionWin)}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="relative w-full" style={{ aspectRatio: GAME_ASPECT }}>
            <div ref={hostRef} className="absolute inset-0" />
            {!engine && (
              <div className="absolute inset-0 grid place-items-center rounded-[1.5rem] bg-ink-800/50" role="status">
                <span className="flex items-center gap-2 text-sm font-semibold text-white">
                  <LoaderCircle size={18} className="animate-spin" /> Loading reels…
                </span>
              </div>
            )}
          </div>

          {/* Desktop / tablet control bar */}
          <div className="glass gold-frame mt-3 hidden items-center gap-4 rounded-3xl px-5 py-3 md:flex">
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-4">
              <Stat label="Balance" value={formatCoins(user.balance)} />
              <Stat label={inFreeSpins ? 'Free spin win' : 'Win'} value={formatCoins(lastWin)} highlight={lastWin > 0} />
            </div>
            <div className="flex items-center gap-2">
              <ToggleButton
                icon={Repeat}
                label="Auto"
                active={!!auto}
                onClick={() => (auto ? stopAuto('Autoplay stopped.') : setAutoOpen(true))}
                disabled={!engine || (!auto && (busy || inFreeSpins))}
                title={auto ? 'Stop autoplay' : 'Autoplay settings'}
              />
              <ToggleButton icon={Zap} label="Turbo" active={turbo} onClick={() => setTurbo((t) => !t)} />
            </div>
            <div className="flex flex-col items-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-haze">Total bet</p>
              <div className="flex items-center gap-2">
                <RoundButton onClick={() => changeBet(-1)} disabled={betLocked || betIndex === 0} label="Lower bet">
                  <Minus size={18} />
                </RoundButton>
                <output className="flex min-w-20 items-center justify-center gap-1.5 font-display text-xl font-semibold tabular-nums text-white" aria-live="polite">
                  <Coins size={16} className="text-gold-300" />
                  {formatCoins(shownBet)}
                </output>
                <RoundButton onClick={() => changeBet(1)} disabled={betLocked || !config || betIndex === config.bets.length - 1} label="Raise bet">
                  <Plus size={18} />
                </RoundButton>
              </div>
              <button
                type="button"
                onClick={maxBet}
                disabled={betLocked || !config}
                className="mt-0.5 text-[11px] font-bold uppercase tracking-wider text-gold-300 hover:text-gold-100 disabled:opacity-40"
              >
                Max bet
              </button>
            </div>
            <SpinButton mode={spinMode} onClick={primaryAction} disabled={spinDisabled} autoLeft={autoLeft} freeLeft={free.remaining} />
          </div>

          <p className="mt-2 min-h-5 px-1 text-center text-sm" role="status" aria-live="polite">
            {message ? (
              <span className={message.tone === 'error' ? 'font-semibold text-pink-200' : 'font-semibold text-white'}>{message.text}</span>
            ) : !canAfford ? (
              <span className="font-semibold text-pink-200">Your balance is lower than this bet. Choose a smaller bet.</span>
            ) : (
              <span className="hidden text-haze md:inline">Space to spin · Space again to stop the reels</span>
            )}
          </p>
        </div>

        {/* Side panel (below the game on phones) */}
        <aside className="flex flex-col gap-4">
          <LiveWinsPanel limit={6} />
          <RecentSpins rounds={history.slice(0, 6)} />
        </aside>
      </div>

      {/* Phone control dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-ink-900/90 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-3 items-end">
          <Stat label="Balance" value={formatCoins(user.balance)} />
          <Stat label="Bet" value={formatCoins(shownBet)} align="center" />
          <Stat label={inFreeSpins ? 'Free win' : 'Win'} value={formatCoins(lastWin)} highlight={lastWin > 0} align="right" />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <ToggleButton
            icon={Repeat}
            label="Auto"
            active={!!auto}
            onClick={() => (auto ? stopAuto('Autoplay stopped.') : setAutoOpen(true))}
            disabled={!engine || (!auto && (busy || inFreeSpins))}
          />
          <RoundButton onClick={() => changeBet(-1)} disabled={betLocked || betIndex === 0} label="Lower bet">
            <Minus size={18} />
          </RoundButton>
          <SpinButton size="md" mode={spinMode} onClick={primaryAction} disabled={spinDisabled} autoLeft={autoLeft} freeLeft={free.remaining} />
          <RoundButton onClick={() => changeBet(1)} disabled={betLocked || !config || betIndex === config.bets.length - 1} label="Raise bet">
            <Plus size={18} />
          </RoundButton>
          <ToggleButton icon={Zap} label="Turbo" active={turbo} onClick={() => setTurbo((t) => !t)} />
        </div>
      </div>

      {config && (
        <>
          <RoundResult result={result} onDone={() => setResult(null)} fast={turbo || !!auto} />
          <PaytableDialog open={paytableOpen} onClose={() => setPaytableOpen(false)} config={config} bet={shownBet} />
          <AutoplaySheet open={autoOpen} onClose={() => setAutoOpen(false)} onStart={startAuto} bet={bet} />
        </>
      )}
    </section>
  )
}
