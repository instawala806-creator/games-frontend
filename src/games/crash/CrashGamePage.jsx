import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, LoaderCircle, Plus, Volume2, VolumeX } from 'lucide-react'
import { api, formatCoins } from '../../lib/api'
import { useAuth } from '../../features/auth/useAuth'
import { useRealtime } from '../../features/realtime/realtimeContext'
import { OnlineBadge } from '../../features/realtime/LiveWinsPanel'
import RoundResult from '../../design/ui/RoundResult'
import { roundResult } from '../../design/ui/roundOutcome'
import { cn } from '../../design/ui/cn'
import { sfx } from '../slot/sound'
import CrashCurve from './CrashCurve'
import BetPanel from './BetPanel'
import { CrashHistory, RoomPanel } from './CrashPanels'
import FairnessDialog from './FairnessDialog'
import AutoPlayDialog from './AutoPlayDialog'
import { afterRound, shouldBet, startRun } from './autoPlay'
import { ONE, formatMultiplier } from './crashMath'

const SLOTS_KEY = 'ng-crash-slots'
const SECOND_KEY = 'ng-crash-second'

const EMPTY_SLOT = { stake: 100, autoCashOut: null }

function loadSlots(count, minBet) {
  const base = Array.from({ length: count }, () => ({ ...EMPTY_SLOT, stake: Math.max(minBet, EMPTY_SLOT.stake) }))
  try {
    const saved = JSON.parse(localStorage.getItem(SLOTS_KEY) ?? 'null')
    if (!Array.isArray(saved)) return base
    return base.map((d, i) => ({
      stake: Number.isInteger(saved[i]?.stake) ? saved[i].stake : d.stake,
      autoCashOut: Number.isInteger(saved[i]?.autoCashOut) ? saved[i].autoCashOut : null,
    }))
  } catch {
    return base
  }
}

export default function CrashGamePage() {
  const { user } = useAuth()
  const { socket, connected, identified, holdBalance } = useRealtime()

  const [config, setConfig] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [state, setState] = useState(null) // the shared round, as broadcast
  const [mine, setMine] = useState([]) // this player's bets this round
  const [slots, setSlots] = useState([])
  // Most players use one bet; the second slot is there when they want it.
  const [second, setSecond] = useState(() => localStorage.getItem(SECOND_KEY) === '1')
  const [live, setLive] = useState(ONE) // multiplier for the cash-out labels
  // The curve reports the climb ten times a second; the engine note rides it.
  const onMultiplier = useCallback((m) => {
    setLive(m)
    sfx.engineTo(m)
  }, [])
  const [offset, setOffset] = useState(0) // server clock minus ours
  const [pending, setPending] = useState({})
  const [message, setMessage] = useState(null)
  const [fairOpen, setFairOpen] = useState(false)
  const [autoFor, setAutoFor] = useState(null) // which slot's auto-play sheet is open
  const [runs, setRuns] = useState({}) // slot -> the auto run on it
  const [autoRules, setAutoRules] = useState({}) // slot -> the rules last used
  const [settledKey, setSettledKey] = useState(0) // bumped so "My bets" refetches
  const [popup, setPopup] = useState(null)
  const [muted, setMuted] = useState(() => sfx.muted)

  // The socket handlers below run outside React's render, so anything they
  // need to read lives in a ref that an effect keeps up to date.
  const slotsRef = useRef([])
  const balanceRef = useRef(0)
  const placeRef = useRef(() => {})
  const runsRef = useRef({})
  useEffect(() => {
    runsRef.current = runs
  }, [runs])
  useEffect(() => {
    slotsRef.current = slots
  }, [slots])
  useEffect(() => {
    balanceRef.current = user?.balance ?? 0
  }, [user?.balance])

  const flash = useCallback((text, tone = 'error') => {
    setMessage({ text, tone, at: Date.now() })
    setTimeout(() => setMessage((m) => (m && Date.now() - m.at >= 2600 ? null : m)), 2800)
  }, [])

  // ------------------------------------------------------------ the config

  useEffect(() => {
    let alive = true
    api('/games/crash/config')
      .then(({ config: c }) => {
        if (!alive) return
        setConfig(c)
        setSlots(loadSlots(c.betSlots, c.minBet))
      })
      .catch((err) => alive && setLoadError(err.message))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (slots.length) localStorage.setItem(SLOTS_KEY, JSON.stringify(slots))
  }, [slots])

  useEffect(() => () => holdBalance(false), [holdBalance])

  // -------------------------------------------------------------- the room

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

  useEffect(() => {
    if (!socket || !config) return undefined
    let alive = true
    let retry

    let lastRound = null

    const onState = (s) => {
      // The server's clock, as near as a one-way trip lets us judge it. The
      // estimate lands slightly behind, which is the safe side: the curve
      // never shows more than the server would actually pay.
      setOffset(s.serverNow - Date.now())
      setState((prev) => {
        if (prev?.phase !== s.phase) {
          if (s.phase === 'running') {
            sfx.takeOff()
            sfx.engineStart()
          }
          if (s.phase === 'crashed') sfx.flyAway()
          if (s.phase === 'betting') sfx.engineStop(0.2)
        }
        return s
      })
      if (s.phase !== 'running') setLive(s.phase === 'crashed' ? (s.crashPoint ?? ONE) : ONE)

      // A betting window has just opened: clear the last result and let any
      // auto run put its next stake on the board.
      if (s.phase === 'betting' && s.roundNo !== lastRound) {
        lastRound = s.roundNo
        setPopup(null)
        setMine([])
        for (const [slot, run] of Object.entries(runsRef.current)) {
          const i = Number(slot)
          if (!shouldBet(run, { balance: balanceRef.current })) continue
          placeRef.current(i, { ...slotsRef.current[i], stake: run.stake })
        }
      }
    }
    const onMine = ({ bets }) => setMine(bets)
    const onTick = (t) => setOffset(t.at - Date.now())
    const onNotice = ({ text }) => flash(text, 'info')
    const onSettled = ({ roundNo, crashPoint, staked, paid, cashedAt, bets = [] }) => {
      setSettledKey((k) => k + 1)
      // Each run follows only its own slot, and stops itself the moment one
      // of the player's own limits is reached.
      setRuns((prev) => {
        const next = { ...prev }
        for (const [slot, run] of Object.entries(prev)) {
          const row = bets.find((b) => b.slot === Number(slot))
          if (!row) continue
          const { run: after, stopped } = afterRound(run, row, {
            minBet: config.minBet,
            maxBet: config.maxBet,
            balance: balanceRef.current + paid,
          })
          if (after) next[slot] = after
          else {
            delete next[slot]
            if (stopped) flash(stopped, 'info')
          }
        }
        return next
      })
      setPopup(
        roundResult({
          id: `crash-${roundNo}`,
          stake: staked,
          paid,
          detail: cashedAt.length
            ? `Out at ${cashedAt.map((m) => `${formatMultiplier(m)}×`).join(' and ')} · flew away at ${formatMultiplier(crashPoint)}×`
            : `Flew away at ${formatMultiplier(crashPoint)}×`,
        }),
      )
    }

    const watch = () => {
      socket
        .timeout(8000)
        .emitWithAck('crash:watch', {})
        .then((res) => {
          if (!alive || !res?.ok) return
          onState(res.state)
          setMine(res.mine ?? [])
        })
        .catch(() => {
          if (alive && socket.connected) retry = setTimeout(watch, 1500)
        })
    }

    socket.on('crash:state', onState)
    socket.on('crash:mine', onMine)
    socket.on('crash:tick', onTick)
    socket.on('crash:notice', onNotice)
    socket.on('crash:settled', onSettled)
    socket.on('connect', watch)
    if (socket.connected) watch()

    return () => {
      alive = false
      clearTimeout(retry)
      socket.off('crash:state', onState)
      socket.off('crash:mine', onMine)
      socket.off('crash:tick', onTick)
      socket.off('crash:notice', onNotice)
      socket.off('crash:settled', onSettled)
      socket.off('connect', watch)
      if (socket.connected) socket.emit('crash:leave', {})
    }
  }, [socket, config, flash])

  // The table without a socket. A dropped connection used to leave the page
  // on "Opening the table…" for as long as it lasted; this keeps the real
  // round, its clock and its history on screen from the API while the socket
  // finds its way back. Betting still needs the socket, and says so.
  useEffect(() => {
    if (connected || !config) return undefined
    let alive = true
    let timer
    const pull = async () => {
      try {
        const { state: s } = await api('/games/crash/state')
        if (!alive) return
        if (s) {
          setOffset(s.serverNow - Date.now())
          setState(s)
          if (s.phase !== 'running') setLive(s.phase === 'crashed' ? (s.crashPoint ?? ONE) : ONE)
        }
      } catch {
        /* keep trying: the next pull is already scheduled */
      }
      if (alive) timer = setTimeout(pull, 2000)
    }
    pull()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [connected, config])

  // ------------------------------------------------------- round bookkeeping

  const phase = state?.phase ?? 'idle'
  const betting = phase === 'betting'
  const betOf = useCallback((slot) => mine.find((b) => b.slot === slot) ?? null, [mine])
  // A slot with coins on the table always stays on screen, shown or not.
  const showSlot = (i) => i === 0 || second || !!betOf(i)

  const setSlot = (i, patch) => setSlots((list) => list.map((s, n) => (n === i ? { ...s, ...patch } : s)))
  const mark = (i, on) => setPending((p) => ({ ...p, [i]: on }))

  const place = useCallback(
    async (i, slotState) => {
      const s = slotState ?? slotsRef.current[i]
      if (!s) return
      sfx.unlock()
      mark(i, true)
      holdBalance(true)
      const res = await send('crash:bet', { slot: i, stake: s.stake, autoCashOut: s.autoCashOut })
      holdBalance(false)
      mark(i, false)
      if (res) sfx.chip()
    },
    [send, holdBalance],
  )
  useEffect(() => {
    placeRef.current = place
  }, [place])

  const cancel = async (i) => {
    mark(i, true)
    await send('crash:cancel', { slot: i })
    mark(i, false)
  }

  const cashOutRef = useRef(null)
  const cashOut = async (i) => {
    mark(i, true)
    const res = await send('crash:cashout', { slot: i })
    mark(i, false)
    if (res) {
      sfx.cashOut(res.multiplier >= 300 ? 2 : 1)
      navigator.vibrate?.(res.multiplier >= 300 ? [18, 40, 18] : 22)
      flash(`Out at ${formatMultiplier(res.multiplier)}× for ${formatCoins(res.payout)}`, 'good')
    }
  }

  const startAuto = (i, rules) => {
    setAutoRules((r) => ({ ...r, [i]: rules }))
    setRuns((r) => ({ ...r, [i]: startRun(rules, slots[i].stake) }))
    flash(`Auto play armed on bet ${i + 1}. It starts with the next round.`, 'info')
  }
  const stopAuto = (i) =>
    setRuns((r) => {
      const next = { ...r }
      delete next[i]
      return next
    })

  useLayoutEffect(() => {
    cashOutRef.current = cashOut
  })

  const toggleSound = () => {
    sfx.setMuted(!muted)
    setMuted(!muted)
  }

  // --------------------------------------------------------------- the view

  const nowMs = useNow(betting)
  const countdown = betting && state?.phaseEndsAt ? Math.max(0, state.phaseEndsAt - (nowMs + offset)) : 0
  // The last three seconds of the window get a tick, so a player looking at
  // their stake rather than the clock still knows it is closing.
  const tickAt = betting ? Math.ceil(countdown / 1000) : 0
  const lastTick = useRef(0)
  useEffect(() => {
    if (tickAt > 0 && tickAt <= 3 && lastTick.current !== tickAt) sfx.betTick(tickAt === 1)
    lastTick.current = tickAt
  }, [tickAt])
  useEffect(() => () => sfx.engineStop(0), [])

  // Space or Enter takes the first bet that is still flying off the table.
  // A crash round is decided in tenths of a second: reaching for a key beats
  // reaching for a button, and it is the one shortcut worth having here.
  const flyingBet = phase === 'running' ? mine.find((b) => !b.cashedAt) : null
  const cashRef = useRef(null)
  useEffect(() => {
    cashRef.current = flyingBet ? flyingBet.slot : null
  }, [flyingBet])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return
      const el = document.activeElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON')) return
      if (cashRef.current == null) return
      e.preventDefault()
      cashOutRef.current?.(cashRef.current)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const bettingLeft = config && betting ? Math.min(1, Math.max(0, countdown / (config.betSeconds * 1000))) : 0

  // Keyed by phase, not by the words: the countdown changes ten times a
  // second and a new key each time would leave ghosts mid-fade.
  const banner = useMemo(() => {
    if (phase === 'idle') return 'Opening the table…'
    if (betting) return 'Place your bets'
    if (phase === 'crashed') return 'Next round in a moment'
    return null
  }, [phase, betting])

  if (loadError) {
    return (
      <section className="mx-auto max-w-xl px-5 py-16 text-center">
        <h1 className="font-display text-2xl text-gold-100">Brass Ascent is closed</h1>
        <p className="mt-3 text-haze">{loadError}</p>
        <Link to="/lobby" className="mt-6 inline-flex items-center gap-2 text-gold-200 hover:text-gold-100">
          <ArrowLeft size={16} /> Back to the lobby
        </Link>
      </section>
    )
  }

  if (!config) {
    return (
      <section className="grid min-h-[60vh] place-items-center text-haze">
        <LoaderCircle size={28} className="animate-spin" />
      </section>
    )
  }

  const cashedOut = mine.filter((b) => b.cashedAt)
  const players = state?.players ?? []
  const totals = state?.totals ?? { players: 0, bets: 0, staked: 0 }

  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-3 px-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-6 sm:pt-3">
      <div className="flex items-center justify-between gap-2">
        <Link to="/lobby" className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-mist/85 hover:text-white">
          <ArrowLeft size={18} /> <span className="hidden sm:inline">Lobby</span>
        </Link>
        <div className="flex min-w-0 flex-col items-center">
          <h1 className="truncate font-display text-lg font-semibold text-gold sm:text-xl">
            {config.name} <span className="align-middle text-[10px] uppercase tracking-[0.3em] text-haze">Live</span>
          </h1>
          <OnlineBadge />
        </div>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-mist/80 hover:bg-white/10 hover:text-white"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </div>

      <CrashHistory history={state?.history ?? []} stats={state?.stats} onOpenFairness={() => setFairOpen(true)} />

      {/* On a phone the cash-out button has to be within thumb's reach, so the
          climb and the bets come first and the room list follows. On a wide
          screen the list moves into a column beside them. */}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="relative overflow-hidden rounded-3xl border-[5px] border-[#6b4124] shadow-[inset_0_0_0_2px_rgb(217_184_115/0.45),inset_0_0_80px_rgb(4_14_10/0.55),0_20px_48px_-20px_rgb(4_14_10/0.85)]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_28%_0%,#1c4534,#0a1d16_70%)]" />
          <CrashCurve
            phase={phase}
            startedAt={state?.startedAt ?? null}
            growthRate={state?.growthRate ?? config.growthRate}
            clockOffset={offset}
            crashPoint={state?.crashPoint ?? null}
            onMultiplier={onMultiplier}
            className="relative h-[clamp(14rem,42vh,24rem)] w-full"
          />

          <AnimatePresence>
            {banner && (
              <motion.div
                key={phase}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="pointer-events-none absolute inset-x-0 top-0 bg-[linear-gradient(180deg,rgb(7_23_18/0.92),transparent)] px-4 pb-6 pt-2.5"
              >
                <p className="text-center text-xs font-bold uppercase tracking-[0.26em] text-gold-200">
                  {banner}
                  {betting && <span className="ml-2 tabular-nums">{(countdown / 1000).toFixed(1)}s</span>}
                </p>
                {betting && (
                  <div className="mx-auto mt-2 h-1 w-full max-w-xs overflow-hidden rounded-full bg-white/12">
                    <div
                      className="h-full rounded-full bg-[linear-gradient(90deg,var(--color-gold-400),var(--color-gold-200))] transition-[width] duration-100 ease-linear"
                      style={{ width: `${bettingLeft * 100}%` }}
                    />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Cashing out is the one moment worth saying twice: once on the
              button the player just pressed, once over the climb they left. */}
          <AnimatePresence>
            {cashedOut.length > 0 && phase === 'running' && (
              <motion.div
                key="cashed"
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-1.5"
              >
                {cashedOut.map((b) => (
                  <span
                    key={b.slot}
                    className="rounded-full border border-jade/50 bg-[linear-gradient(180deg,rgb(31_122_90/0.95),rgb(10_45_34/0.95))] px-4 py-1.5 text-sm font-black tabular-nums text-white shadow-[0_0_30px_-8px_rgb(82_176_126/0.9)]"
                  >
                    <span className="text-white">{formatMultiplier(b.cashedAt)}×</span>
                    <span className="ml-2 text-jade">+{formatCoins(b.payout)}</span>
                  </span>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {(!connected || (user && !identified)) && (
            <p className="absolute inset-x-0 top-0 bg-ink-950/80 py-1.5 text-center text-[11px] font-semibold text-gold-200">
              {connected ? 'Restoring your session…' : 'Reconnecting…'}
            </p>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-start-1 lg:row-start-2">
        {slots.map((s, i) => showSlot(i) && (
          <BetPanel
            key={i}
            index={i}
            config={config}
            phase={phase}
            bet={betOf(i)}
            stake={s.stake}
            autoCashOut={s.autoCashOut}
            run={runs[i] ?? null}
            liveMultiplier={live}
            busy={!!pending[i]}
            disabled={!user || !connected || !identified}
            disabledReason={!user ? 'Sign in to play.' : !connected ? 'Waiting for the table…' : 'Restoring your session…'}
            onStake={(v) => setSlot(i, { stake: v })}
            onAutoCashOut={(v) => setSlot(i, { autoCashOut: v })}
            onOpenAuto={() => setAutoFor(i)}
            onStopAuto={() => stopAuto(i)}
            onBet={() => place(i)}
            onCancel={() => cancel(i)}
            onCashOut={() => cashOut(i)}
          />
        ))}
        {!second && !betOf(1) && (
          <button
            type="button"
            onClick={() => {
              setSecond(true)
              localStorage.setItem(SECOND_KEY, '1')
            }}
            className="grid min-h-14 place-items-center rounded-2xl border border-dashed border-gold-300/25 bg-ink-950/25 p-3 text-xs font-bold uppercase tracking-[0.2em] text-haze transition-colors hover:border-gold-300/55 hover:text-gold-100 sm:min-h-full"
          >
            <span className="flex items-center gap-2">
              <Plus size={15} /> Second bet
            </span>
          </button>
        )}
        {second && !betOf(1) && (
          <button
            type="button"
            onClick={() => {
              setSecond(false)
              localStorage.setItem(SECOND_KEY, '0')
            }}
            className="sm:col-span-2 -mt-1 justify-self-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-haze hover:text-gold-100"
          >
            Hide second bet
          </button>
        )}
        </div>

        <RoomPanel
          players={players}
          totals={totals}
          maxProfit={config.maxProfit}
          signedIn={!!user}
          reloadKey={settledKey}
          className="min-h-0 max-h-72 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-h-none"
        />
      </div>

      <AnimatePresence>
        {message && (
          <motion.p
            key={message.at}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className={cn(
              'rounded-xl border px-4 py-2 text-center text-sm font-semibold',
              message.tone === 'good' ? 'border-jade/40 bg-jade/12 text-jade' : message.tone === 'info' ? 'border-white/12 bg-ink-950/50 text-haze' : 'border-ruby/40 bg-ruby/12 text-ruby',
            )}
          >
            {message.text}
          </motion.p>
        )}
      </AnimatePresence>

      <p className="text-center text-xs text-haze">
        The multiplier climbs from 1.00×. Cash out before it flies away and you keep stake × multiplier; leave it too
        long and the stake is gone. Every result is fixed before betting opens — check any round yourself.
      </p>

      <RoundResult result={popup} onDone={() => setPopup(null)} />
      {autoFor != null && (
        <AutoPlayDialog
          open
          slot={autoFor}
          stake={slots[autoFor]?.stake ?? config.minBet}
          config={config}
          saved={autoRules[autoFor]}
          onClose={() => setAutoFor(null)}
          onStart={(rules) => startAuto(autoFor, rules)}
        />
      )}

      <FairnessDialog open={fairOpen} onClose={() => setFairOpen(false)} config={config} commitment={state?.commitment} />
    </section>
  )
}

/**
 * The clock, read the way React wants an outside source read: it ticks ten
 * times a second while `active`, and the snapshot is quantised so repeated
 * renders inside one frame see the same number.
 */
function useNow(active) {
  const subscribe = useCallback(
    (onChange) => {
      if (!active) return () => {}
      const id = setInterval(onChange, 100)
      return () => clearInterval(id)
    },
    [active],
  )
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 50) * 50,
    () => 0,
  )
}
