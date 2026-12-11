import { motion } from 'motion/react'
import { Lock, Play } from 'lucide-react'
import GameArt from './GameArt'
import Badge from '../../design/ui/Badge'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'

// A warm wash behind each game's art, so the three cards still read apart.
const accents = {
  pink: 'from-ruby/25 via-walnut-800/50 to-transparent',
  violet: 'from-felt-500/30 via-walnut-800/50 to-transparent',
  gold: 'from-gold-400/30 via-walnut-800/50 to-transparent',
  sky: 'from-teal/28 via-walnut-800/50 to-transparent',
}

// What the little badge over the art calls this kind of game.
const KIND = { slots: 'Slot', table: 'Table', crash: 'Crash' }

export default function GameCard({ game, index = 0, headingLevel: H = 'h3' }) {
  const available = game.status === 'available'
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -6 }}
      className="group glass gold-frame relative flex flex-col overflow-hidden rounded-3xl shadow-card"
    >
      <div className={cn('relative aspect-[16/10] overflow-hidden bg-gradient-to-b', accents[game.accent])}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgb(10_29_22/0.85),transparent_62%)]" />
        <GameArt
          art={game.art}
          className="relative h-full w-full px-4 pb-3 pt-12 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        {/* sheen sweep on hover */}
        <div className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-gold-100/12 to-transparent opacity-0 transition-all duration-700 group-hover:left-[120%] group-hover:opacity-100" />
        <div className="absolute left-4 top-4 flex gap-2">
          <Badge tone="muted">{KIND[game.category] ?? 'Table'}</Badge>
        </div>
        <div className="absolute right-4 top-4">
          {available ? (
            <Badge tone="gold">Play now</Badge>
          ) : (
            <Badge tone="violet">{game.status === 'maintenance' ? 'Maintenance' : 'Coming soon'}</Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-6">
        <H className="font-display text-xl font-semibold tracking-wide text-gold-100">{game.name}</H>
        <p className="text-sm font-semibold text-gold-200">{game.tagline}</p>
        <p className="text-sm leading-relaxed text-haze">{game.description}</p>
        <ul className="mt-1 flex flex-wrap gap-2" aria-label="Game features">
          {game.tags.map((t) => (
            <li key={t} className="rounded-md border border-white/8 bg-white/[0.03] px-2 py-1 text-xs text-mist/80">
              {t}
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4">
          {available ? (
            <Button to={`/play/${game.id}`} className="w-full">
              <Play size={16} /> Play {game.name}
            </Button>
          ) : (
            <Button variant="glass" disabled className="w-full">
              <Lock size={15} /> {game.status === 'maintenance' ? 'Temporarily closed' : 'Coming soon'}
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  )
}
