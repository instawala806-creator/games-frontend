import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Lock, Play } from 'lucide-react'
import GameArt from './GameArt'
import { cn } from '../../design/ui/cn'

/**
 * One game, small.
 *
 * The home page is a shelf of these and nothing else, so each has to say
 * what the game is and get out of the way: the art, the name, one short
 * line, and the whole tile is the button. Four across on a desktop, two on
 * a phone — small enough to take them all in at a glance.
 *
 * A game that cannot be played yet stays on the shelf, dimmed and not
 * clickable, rather than disappearing: people ask where it went.
 */

// A wash behind the art, so the tiles still read apart at this size.
const accents = {
  pink: 'from-ruby/30 to-transparent',
  violet: 'from-felt-500/35 to-transparent',
  gold: 'from-gold-400/35 to-transparent',
  sky: 'from-teal/32 to-transparent',
}

const KIND = { slots: 'Slot', table: 'Table', crash: 'Crash' }

export default function GameTile({ game, index = 0 }) {
  const available = game.status === 'available'
  const label = game.status === 'maintenance' ? 'Closed' : 'Soon'

  const inner = (
    <>
      <div className={cn('relative aspect-[4/3] overflow-hidden bg-gradient-to-b', accents[game.accent])}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_125%,rgb(10_29_22/0.9),transparent_60%)]" />
        <GameArt
          art={game.art}
          className={cn(
            'relative h-full w-full px-3 pb-2 pt-7 transition-transform duration-500 ease-out',
            available && 'group-hover:scale-[1.06]',
          )}
        />
        <span className="absolute left-2.5 top-2.5 rounded-md bg-ink-950/60 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-white/85">
          {KIND[game.category] ?? 'Table'}
        </span>
        {!available && (
          <span className="absolute right-2.5 top-2.5 rounded-md bg-ink-950/75 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-gold-200">
            {label}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-0.5 px-3 py-2.5">
        <p className="truncate font-display text-sm font-semibold text-gold-100">{game.name}</p>
        <p className="line-clamp-2 text-xs leading-snug text-haze">{game.tagline}</p>
        <span
          className={cn(
            'mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold',
            available ? 'bg-gold-300 text-ink-950 group-hover:bg-gold-200' : 'bg-white/8 text-haze',
          )}
        >
          {available ? (
            <>
              <Play size={12} /> Play
            </>
          ) : (
            <>
              <Lock size={12} /> {label}
            </>
          )}
        </span>
      </div>
    </>
  )

  const shell = cn(
    'group glass gold-frame relative flex flex-col overflow-hidden rounded-2xl shadow-card',
    available
      ? 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-300'
      : 'opacity-65',
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
      whileHover={available ? { y: -4 } : undefined}
    >
      {available ? (
        <Link to={`/play/${game.id}`} aria-label={`Play ${game.name}`} className={shell}>
          {inner}
        </Link>
      ) : (
        // Not a link and not focusable: there is nowhere for it to go yet.
        <div className={shell} aria-label={`${game.name} — ${label.toLowerCase()}`}>
          {inner}
        </div>
      )}
    </motion.div>
  )
}
