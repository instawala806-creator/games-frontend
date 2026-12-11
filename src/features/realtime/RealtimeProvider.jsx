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
  const [available, setAvailable] = useState(true)
  const [socket, setSocket] = useState(null)
  const held = useRef(false)
  const pendingBalance = useRef(null)
  const userId = user?.id ?? null

  useEffect(() => {
    if (status === 'loading') return
    let sock = null
    let cancelled = false
    realtimeAvailable().then((ok) => {
      setAvailable(ok)
      if (!ok || cancelled) return
      // One connection per signed-in identity; reconnects on sign-in / sign-out.
      const socket = io(socketOrigin(), { path: '/socket.io', withCredentials: true, transports: ['polling', 'websocket'], reconnectionAttempts: 5 })
      sock = socket
      setSocket(socket)
      socket.on('connect', () => setConnected(true))
      socket.on('disconnect', () => setConnected(false))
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
      sock?.close()
      setSocket(null)
      setConnected(false)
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

  const value = useMemo(() => ({ online, wins, connected, available, holdBalance, socket }), [online, wins, connected, available, holdBalance, socket])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}
