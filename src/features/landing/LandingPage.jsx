import { useAuth } from '../auth/useAuth'
import { useGames } from '../lobby/useGames'
import GameTile from '../lobby/GameTile'
import { SITE } from '../../config/site'

/**
 * The home page is the shelf.
 *
 * Somebody arriving here wants to play, so there is nothing to scroll past
 * on the way: the games are the first thing on the page and very nearly the
 * only thing. Each tile says what its game is in a line and opens it in one
 * tap. Everything else — the search, the categories, the long write-ups —
 * lives in the lobby for whoever wants it.
 */

export default function LandingPage() {
  const { games, error } = useGames()
  const { user } = useAuth()
  const playable = games.filter((g) => g.status === 'available').length

  return (
    <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="font-display text-2xl font-semibold text-gold-100 sm:text-3xl">
            Pick a game
          </h1>
          <p className="mt-1 text-sm text-haze">
            {playable > 0
              ? `${playable} ${playable === 1 ? 'game is' : 'games are'} open right now. Tap one to play.`
              : 'The tables are being set. Check back in a moment.'}
          </p>
        </div>
        {!user && (
          <p className="text-sm font-semibold text-gold-200">10,000 free coins when you join</p>
        )}
      </header>

      {error && (
        <p role="status" className="mt-4 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-haze">
          Showing the usual line-up — we could not reach the server to check what is open.
        </p>
      )}

      {/* Small tiles: two across on a phone, four on a desktop. */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {games.map((game, i) => (
          <GameTile key={game.id} game={game} index={i} />
        ))}
      </div>

      <p className="mt-8 text-center text-xs text-haze">{SITE.disclaimer}</p>
    </section>
  )
}
