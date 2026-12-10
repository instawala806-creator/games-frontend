import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Search, X } from 'lucide-react'
import GameCard from './GameCard'
import { CATEGORIES } from './games'
import { useGames } from './useGames'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'

export default function LobbyPage() {
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const { games, error } = useGames()

  const counts = useMemo(() => {
    const c = { all: games.length }
    for (const g of games) c[g.category] = (c[g.category] ?? 0) + 1
    return c
  }, [games])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return games.filter(
      (g) =>
        (category === 'all' || g.category === category) &&
        (!q || [g.name, g.tagline, g.description, ...g.tags].some((s) => s.toLowerCase().includes(q))),
    )
  }, [games, category, query])

  const reset = () => {
    setCategory('all')
    setQuery('')
  }

  return (
    <div className="mx-auto max-w-7xl px-5 pb-8 pt-10 sm:px-8 sm:pt-14">
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"
      >
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-gold-400">The Lobby</p>
          <h1 className="font-display text-4xl font-semibold text-gold-100 neon-violet sm:text-5xl">
            Choose your <span className="text-gold-shimmer">table</span>
          </h1>
          <p className="mt-3 max-w-xl text-haze">
            Every game here is played with virtual coins. New tables open as they're finished.
          </p>
        </div>

        <label className="glass flex h-12 w-full items-center gap-3 rounded-full px-5 focus-within:ring-1 focus-within:ring-gold-300/60 lg:w-80">
          <Search size={18} className="shrink-0 text-gold-300" aria-hidden="true" />
          <span className="sr-only">Search games</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search games"
            maxLength={60}
            className="h-full w-full bg-transparent text-sm text-mist placeholder:text-haze/70 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-haze hover:bg-white/10 hover:text-mist"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </label>
      </motion.header>

      <div role="tablist" aria-label="Game categories" className="mt-8 flex gap-2 overflow-x-auto pb-2">
        {CATEGORIES.map((c) => {
          const active = category === c.id
          return (
            <button
              key={c.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => setCategory(c.id)}
              className={cn(
                'relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors',
                active ? 'text-ink-950' : 'text-haze hover:text-mist',
              )}
            >
              {active && (
                <motion.span
                  layoutId="lobby-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400))] shadow-glow-gold"
                />
              )}
              <span className="relative">
                {c.label}
                <span className={cn('ml-2 text-xs', active ? 'text-ink-800' : 'text-haze/70')}>{counts[c.id] ?? 0}</span>
              </span>
            </button>
          )
        })}
      </div>

      {error && (
        <p role="status" className="mt-4 rounded-xl border border-neon-pink/50 bg-neon-pink/15 px-4 py-3 text-sm text-white">
          Live game status is unavailable right now ({error}). Games can't be launched until the server is reachable.
        </p>
      )}

      <p className="sr-only" aria-live="polite">
        {visible.length} {visible.length === 1 ? 'game' : 'games'} shown
      </p>

      <motion.div layout className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence mode="popLayout">
          {visible.map((game, i) => (
            <GameCard key={game.id} game={game} index={i} headingLevel="h2" />
          ))}
        </AnimatePresence>
      </motion.div>

      {visible.length === 0 && (
        <div className="glass mt-6 flex flex-col items-center gap-4 rounded-3xl px-6 py-16 text-center">
          <p className="font-display text-xl text-gold-100">No games match your search</p>
          <p className="text-sm text-haze">Try another name, or show every game.</p>
          <Button variant="glass" size="sm" onClick={reset}>
            Show all games
          </Button>
        </div>
      )}
    </div>
  )
}
