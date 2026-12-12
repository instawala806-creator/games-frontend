import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { RealtimeContext } from './realtimeContext'
import { useAuth } from '../auth/useAuth'
import { api } from '../../lib/api'

// Socket server lives with the API.
// VITE_SOCKET_URL takes priority (needed on Vercel where /socket.io cannot be proxied).
// Falls back to VITE_API_URL origin, then undefined (same origin, for dev proxy).
function socketOrigin() {
  const socket = import.meta.env.VITE_SOCKET_URL
  if (socket) return socket.replace(/\/$/, '')
  const api = import.meta.env.VITE_API_URL
  if (!api || api.startsWith('/')) return undefined
  return new URL(api).origin
}

// When the socket server is on another origin — Vercel in front, Render
// behind — the browser will not send the session cookie with the connection,
// so the table would see every player as a guest and refuse their bets. The
// page asks the API over its own origin, where the cookie does work, for a
// short-lived ticket and hands that over as the socket connects. Socket.io
// calls this again on every reconnect, so a fresh ticket is always used.
function withTicket(signedIn) {
  return (cb) => {
    if (!signedIn) return cb({})
    api('/auth/socket-ticket', { method: 'POST' })
      .then(({ ticket }) => cb({ token: ticket }))
      .catch(() => cb({})) // connect as a guest; the page says so rather than hanging
  }
}

// Serverless hosting (Vercel) has no socket server: /api/health then says
// realtime: false and we don't try to connect. Asked once per page load.
let realtimeCheck = null
const realtimeAvailable = () =>
  (realtimeCheck ??= api('/health')
    .then((h) => h?.realtime !== false)
    .catch(() => {
      realtimeCheck = null // ask again next time
      return true
    }))

export default function RealtimeProvider({ children }) {
  const { user, status, setBalance } = useAuth()
  const [online, setOnline] = useState(null)
  const [wins, setWins] = useState([])
  const [connected, setConnected] = useState(false)
  // Connected is not the same as recognised: a socket can come up as a guest
  // (expired session, ticket refused) and would then refuse every bet.
  const [identified, setIdentified] = useState(false)
  const [available, setAvailable] = useState(true)
  const [socket, setSocket] = useState(null)
  const held = useRef(false)
  const pendingBalance = useRef(null)
  const userId = user?.id ?? null

  useEffect(() => {
    if (status === 'loading') return
    let sock = null
    let cancelled = false
    let retryTimer = null
    realtimeAvailable().then((ok) => {
      setAvailable(ok)
      if (!ok || cancelled) return
      // One connection per signed-in identity; reconnects on sign-in / sign-out.
      const socket = io(socketOrigin(), {
        path: '/socket.io',
        withCredentials: true,
        transports: ['polling', 'websocket'],
        auth: withTicket(!!userId),
        // A live table must find its way back on its own: a dropped
        // connection that never retries leaves a player watching nothing.
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 700,
        reconnectionDelayMax: 5000,
      })
      sock = socket
      setSocket(socket)
      let retries = 0
      socket.on('connect', () => setConnected(true))
      socket.on('disconnect', () => {
        setConnected(false)
        setIdentified(false)
      })
      socket.on('session', (s) => {
        const signedIn = !!s?.signedIn
        setIdentified(signedIn)
        if (signedIn) {
          retries = 0
          return
        }
        // Signed in on this page but a guest on the socket: the ticket did
        // not get there. Reconnect with a fresh one a couple of times before
        // settling for the message on the table.
        if (!userId || retries >= 3) return
        retries += 1
        clearTimeout(retryTimer)
        retryTimer = setTimeout(() => {
          if (cancelled || !socket.connected) return
          socket.disconnect()
          socket.connect()
        }, 900 * retries)
      })
      socket.on('online', (n) => setOnline(n))
      socket.on('wins:recent', (list) => setWins(list))
      socket.on('win', (item) => setWins((w) => [item, ...w.filter((x) => x.id !== item.id)].slice(0, 20)))
      socket.on('balance', ({ balance }) => {
        // While a game animates a round, hold balance pushes so the result isn't spoiled.
        if (held.current) pendingBalance.current = balance
        else setBalance(balance)
      })
    })
    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      sock?.close()
      setSocket(null)
      setConnected(false)
      setIdentified(false)
    }
  }, [userId, status, setBalance])


  const holdBalance = useCallback(
    (hold) => {
      held.current = hold
      if (!hold && pendingBalance.current !== null) {
        setBalance(pendingBalance.current)
        pendingBalance.current = null
      }
    },
    [setBalance],
  )

  const value = useMemo(
    () => ({ online, wins, connected, identified, available, holdBalance, socket }),
    [online, wins, connected, identified, available, holdBalance, socket],
  )
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}
