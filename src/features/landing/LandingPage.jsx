import { motion } from 'motion/react'
import { ArrowRight, Coins, Gem, Smartphone } from 'lucide-react'
import Button from '../../design/ui/Button'
import GlassCard from '../../design/ui/GlassCard'
import SectionHeading from '../../design/ui/SectionHeading'
import GameCard from '../lobby/GameCard'
import SlotArt from '../lobby/art/SlotArt'
import RouletteArt from '../lobby/art/RouletteArt'
import BlackjackArt from '../lobby/art/BlackjackArt'
import { useGames } from '../lobby/useGames'
import { SITE } from '../../config/site'

const ease = [0.22, 1, 0.36, 1]

const PRINCIPLES = [
  {
    icon: Coins,
    title: 'Virtual coins only',
    body: 'Play for the thrill, not the stakes. Coins have no cash value and are never bought, sold or withdrawn.',
  },
  {
    icon: Gem,
    title: 'Original games',
    body: 'Every reel symbol, wheel and card table is designed in-house for this lounge.',
  },
  {
    icon: Smartphone,
    title: 'Any screen',
    body: 'The lobby and tables adapt to phones, tablets and wide desktop displays.',
  },
]

function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]">
      <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(closest-side,rgb(122_63_240/0.45),transparent)] blur-2xl" />
      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotate: -4 }}
        animate={{ opacity: 1, scale: 1, rotate: -4 }}
        transition={{ duration: 0.9, ease, delay: 0.2 }}
        className="absolute left-[2%] top-[6%] w-[62%]"
      >
        <GlassCard className="animate-float p-3 [animation-delay:-2s]">
          <RouletteArt className="w-full" />
        </GlassCard>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, scale: 0.9, rotate: 6 }}
        animate={{ opacity: 1, scale: 1, rotate: 6 }}
        transition={{ duration: 0.9, ease, delay: 0.35 }}
        className="absolute right-[0%] top-[30%] w-[58%]"
      >
        <GlassCard className="animate-float p-3 [animation-delay:-4s]">
          <BlackjackArt className="w-full" />
        </GlassCard>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease, delay: 0.5 }}
        className="absolute bottom-[4%] left-[10%] w-[70%]"
      >
        <GlassCard className="animate-float p-3 shadow-glow-deep">
          <SlotArt className="w-full" />
        </GlassCard>
      </motion.div>
    </div>
  )
}

export default function LandingPage() {
  const { games } = useGames()
  return (
    <>
      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-10 sm:px-8 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:pb-24">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease }}
            className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.24em] text-gold-200"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-ruby shadow-[0_0_10px_var(--color-ruby)]" />
            Virtual-coin social casino
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease, delay: 0.1 }}
            className="mt-6 font-display text-5xl font-semibold leading-[1.05] text-gold-100 sm:text-6xl xl:text-7xl"
          >
            Where the night
            <br />
            plays in <span className="text-gold-shimmer">gold</span>.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease, delay: 0.2 }}
            className="mt-6 max-w-lg text-lg leading-relaxed text-haze"
          >
            {SITE.tagline} Spin original reels, call the wheel and take on the dealer, in a lounge built for the late hours.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease, delay: 0.3 }}
            className="mt-9 flex flex-wrap gap-3"
          >
            <Button to="/lobby" size="lg">
              Enter the Lobby <ArrowRight size={18} />
            </Button>
            <Button href="#games" variant="glass" size="lg">
              See the games
            </Button>
          </motion.div>
        </div>

        <HeroVisual />
      </section>

      {/* Featured games */}
      <section id="games" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 sm:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            eyebrow="On the floor"
            title="Four ways to play"
            description="A five-reel slot, a single-zero wheel, a classic twenty-one table and a climb you cash out of."
          />
          <Button to="/lobby" variant="ghost" className="self-start sm:self-auto">
            Open the Lobby <ArrowRight size={16} />
          </Button>
        </div>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game, i) => (
            <GameCard key={game.id} game={game} index={i} />
          ))}
        </div>
      </section>

      {/* Principles */}
      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <SectionHeading eyebrow="House rules" title="Built for play, not for pay" align="center" />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PRINCIPLES.map(({ icon: Icon, title, body }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.6, ease, delay: i * 0.08 }}
            >
              <GlassCard className="h-full p-7">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[linear-gradient(160deg,var(--color-gold-300),var(--color-gold-600))] text-ink-950 shadow-glow-gold">
                  <Icon size={22} />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold text-gold-100">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-haze">{body}</p>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="mx-auto max-w-7xl px-5 pt-8 sm:px-8">
        <GlassCard className="relative overflow-hidden px-8 py-14 text-center sm:px-16">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,rgb(122_63_240/0.45),transparent_65%)]" />
          <h2 className="font-display text-3xl font-semibold text-gold-100 sm:text-4xl">
            The tables are <span className="text-gold">waiting</span>.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-haze">Take a look around the lobby and see what's opening next.</p>
          <Button to="/lobby" size="lg" className="mt-8">
            Enter the Lobby <ArrowRight size={18} />
          </Button>
        </GlassCard>
      </section>
    </>
  )
}
