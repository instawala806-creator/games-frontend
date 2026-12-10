import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { GAMES } from './games'

// Merges the server's live game list (enabled / status, managed by admins)
// into the local presentation data (names, art, copy).
let cached = null

export function useGames() {
  const [state, setState] = useState(() => ({ games: cached ?? GAMES, loading: !cached, error: null }))

  useEffect(() => {
    if (cached) return
    let alive = true
    api('/games')
      .then(({ games }) => {
        const byId = new Map(games.map((g) => [g.id, g]))
        cached = GAMES.map((g) => {
          const live = byId.get(g.id)
          if (!live) return { ...g, status: 'coming-soon' }
          return { ...g, status: live.enabled && live.status === 'available' ? 'available' : live.status }
        })
        if (alive) setState({ games: cached, loading: false, error: null })
      })
      .catch((err) => alive && setState({ games: GAMES, loading: false, error: err.message }))
    return () => {
      alive = false
    }
  }, [])

  return state
}
