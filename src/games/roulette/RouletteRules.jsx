import Sheet from '../../design/ui/Sheet'
import { formatCoins } from '../../lib/api'
import { PAYOUTS } from './rules'
import { TYPE_LABEL } from './boardLayout'

const ROWS = [
  ['straight', 'Any single number, including 0', 1],
  ['split', 'Two neighbouring numbers (line between them)', 2],
  ['street', 'A row of three numbers (outer edge)', 3],
  ['trio', '0-1-2 or 0-2-3', 3],
  ['corner', 'Four numbers that meet at a corner', 4],
  ['basket', '0-1-2-3 (corner by the zero)', 4],
  ['line', 'Two adjacent rows: six numbers', 6],
  ['dozen', '1–12, 13–24 or 25–36', 12],
  ['column', 'A line of 12 numbers (2:1 box)', 12],
  ['red', 'Red, black, odd, even, 1–18 or 19–36', 18],
]

export default function RouletteRules({ open, onClose, config }) {
  return (
    <Sheet open={open} onClose={onClose} title="Rules & payouts" wide>
      <div className="space-y-6 text-sm">
        <p className="text-haze">
          European single-zero roulette. Place chips on the table, then spin. The ball lands in one of 37 pockets (0–36).
          If 0 wins, all outside bets lose. Every bet type returns <strong className="text-white">97.3%</strong> on
          average.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left">
            <thead className="text-xs uppercase tracking-wider text-gold-300">
              <tr>
                <th className="py-2 pr-3">Bet</th>
                <th className="py-2 pr-3">Covers</th>
                <th className="py-2 pr-3 text-right">Pays</th>
                <th className="py-2 text-right">Max per spot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {ROWS.map(([type, covers]) => (
                <tr key={type}>
                  <td className="py-2 pr-3 font-semibold text-white">{type === 'red' ? 'Even money' : TYPE_LABEL[type]}</td>
                  <td className="py-2 pr-3 text-haze">{covers}</td>
                  <td className="py-2 pr-3 text-right font-semibold tabular-nums text-gold-200">{PAYOUTS[type]}:1</td>
                  <td className="py-2 text-right tabular-nums text-white">{formatCoins(config.maxBet[type])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-haze">
          <li>
            Table limits: minimum {formatCoins(config.minTotalBet)}, maximum {formatCoins(config.maxTotalBet)} per spin.
          </li>
          <li>Tap a number, a line between numbers or a corner to place the selected chip. Tapping again adds another chip.</li>
          <li>Undo removes your last chip; Clear removes all. After a spin, Spin repeats the same bets and Double doubles them.</li>
          <li>Hot and cold numbers are for fun only: every spin is independent.</li>
          <li>The result is drawn by the server with a cryptographically secure random number generator before the ball is launched.</li>
        </ul>
        <p className="text-xs text-haze/80">Coins are virtual and have no cash value.</p>
      </div>
    </Sheet>
  )
}
