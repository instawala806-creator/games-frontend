import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { RealtimeContext } from './realtimeContext'
import { useAuth } from '../auth/useAuth'

// Socket server lives with the API. With a relative API URL (dev proxy or a
// reverse proxy) it is this page's own origin.
function socketOrigin() {
  const api = import.meta.env.VITE_API_URL
  if (!api || api.startsWith('/')) return undefined
  return new URL(api).origin
}

export default function RealtimeProvider({ children }) {
  const { user, status, setBalance } = useAuth()
  const [online, setOnline] = useState(null)
  const [wins, setWins] = useState([])
  const [connected, setConnected] = useState(false)
  const held = useRef(false)
  const pendingBalance = useRef(null)
  const userId = user?.id ?? null

  useEffect(() => {
    if (status === 'loading') return
    // One connection per signed-in identity; reconnects on sign-in / sign-out.
    const socket = io(socketOrigin(), { path: '/socket.io', withCredentials: true, transports: ['polling', 'websocket'] })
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
    return () => {
      socket.close()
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

  const value = useMemo(() => ({ online, wins, connected, holdBalance }), [online, wins, connected, holdBalance])
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}
