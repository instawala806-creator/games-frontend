import Sheet from '../../design/ui/Sheet'
import { formatCoins } from '../../lib/api'

const PP = [
  ['perfect', 'Perfect pair', 'Same rank and suit (e.g. 7♥ 7♥)'],
  ['coloured', 'Coloured pair', 'Same rank and colour, different suit (7♥ 7♦)'],
  ['mixed', 'Mixed pair', 'Same rank, red and black (7♥ 7♠)'],
]
const TT = [
  ['suitedTrips', 'Suited trips', 'Three identical cards (9♠ 9♠ 9♠)'],
  ['straightFlush', 'Straight flush', 'In sequence and same suit'],
  ['trips', 'Three of a kind', 'Same rank, any suits'],
  ['straight', 'Straight', 'In sequence (A-2-3 and Q-K-A count)'],
  ['flush', 'Flush', 'All the same suit'],
]

function PayTable({ title, about, rows, pays }) {
  return (
    <section>
      <h3 className="font-display text-base font-semibold text-gold-200">{title}</h3>
      <p className="mt-1 text-haze">{about}</p>
      <table className="mt-2 w-full text-left">
        <tbody className="divide-y divide-white/10">
          {rows.map(([k, name, what]) => (
            <tr key={k}>
              <td className="py-1.5 pr-3 font-semibold text-white">{name}</td>
              <td className="py-1.5 pr-3 text-haze">{what}</td>
              <td className="py-1.5 text-right font-bold tabular-nums text-gold-200">{pays[k]}:1</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default function BlackjackRules({ open, onClose, config }) {
  if (!config) return null
  const { perfectPairs: pp, twentyOnePlusThree: tt } = config.sideBets
  return (
    <Sheet open={open} onClose={onClose} title="Rules & payouts" wide>
      <div className="space-y-6 text-sm">
        <section>
          <h3 className="font-display text-base font-semibold text-gold-200">How to play</h3>
          <p className="mt-1 text-haze">
            Beat the dealer by finishing closer to 21 without going over. Cards 2–10 count their number, J/Q/K count 10, and an
            Ace counts 1 or 11. An Ace with a ten-value card as your first two cards is a <strong className="text-white">Blackjack</strong>.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {[
              ['Hit', 'Take another card.'],
              ['Stand', 'Keep your total and end the hand.'],
              ['Double', 'Double your bet for exactly one more card (any first two cards).'],
              ['Split', `Split two cards of equal value into two hands, up to ${config.maxHands} hands. Split Aces get one card each.`],
              ['Insurance', 'When the dealer shows an Ace: half your bet, pays 2:1 if the dealer has Blackjack.'],
              ['Even money', 'With your Blackjack against an Ace, take a guaranteed 1:1 win.'],
            ].map(([t, d]) => (
              <li key={t} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="font-semibold text-white">{t}</p>
                <p className="text-haze">{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="font-display text-base font-semibold text-gold-200">Table rules</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-haze">
            <li>{config.decks} decks, shuffled with a secure random generator before every round.</li>
            <li>Blackjack pays {config.blackjackPays === 1.5 ? '3:2' : '6:5'}; other wins pay 1:1; ties push (your bet comes back).</li>
            <li>Dealer {config.dealerHitsSoft17 ? 'hits soft 17' : 'stands on all 17s'} and checks for Blackjack with an Ace or ten showing.</li>
            <li>Double after split {config.doubleAfterSplit ? 'allowed' : 'not allowed'}. 21 after a split counts as 21, not Blackjack.</li>
            <li>
              Bets {formatCoins(config.minBet)}–{formatCoins(config.maxBet)} coins. Theoretical return with perfect basic strategy: about{' '}
              <strong className="text-white">99.5%</strong>.
            </li>
            <li>An unfinished hand stays on the table: come back any time to finish it.</li>
          </ul>
        </section>

        {pp.enabled && (
          <PayTable title="Perfect Pairs" about={`Optional, ${formatCoins(config.minBet)}–${formatCoins(pp.max)} coins. Wins if your first two cards are a pair.`} rows={PP} pays={pp.pays} />
        )}
        {tt.enabled && (
          <PayTable
            title="21+3"
            about={`Optional, ${formatCoins(config.minBet)}–${formatCoins(tt.max)} coins. Your two cards plus the dealer's up card make a three-card poker hand.`}
            rows={TT}
            pays={tt.pays}
          />
        )}
        <p className="text-xs text-haze">Virtual coins only. Coins have no cash value.</p>
      </div>
    </Sheet>
  )
}
