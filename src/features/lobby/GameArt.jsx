import SlotArt from './art/SlotArt'
import RouletteArt from './art/RouletteArt'
import BlackjackArt from './art/BlackjackArt'
import AviatorArt from './art/AviatorArt'

const ART = { slot: SlotArt, roulette: RouletteArt, blackjack: BlackjackArt, aviator: AviatorArt }

export default function GameArt({ art, className }) {
  const Component = ART[art]
  return Component ? <Component className={className} /> : null
}
