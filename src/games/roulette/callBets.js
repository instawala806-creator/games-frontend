// Racetrack "call bets". Each one is just a fixed bundle of standard table
// bets, so the server settles them with the same rules and limits as any
// other chip on the table. `units` = how many chips of the selected value.
import { BETS, insideKey, WHEEL_ORDER } from './rules'

const s = (...n) => insideKey('straight', n)
const sp = (a, b) => insideKey('split', [a, b])

export const CALL_BETS = {
  voisins: {
    name: 'Voisins du Zéro',
    short: 'Voisins',
    about: '17 numbers around the zero (22 to 25), 9 chips',
    parts: [
      [insideKey('trio', [0, 2, 3]), 2],
      [sp(4, 7), 1],
      [sp(12, 15), 1],
      [sp(18, 21), 1],
      [sp(19, 22), 1],
      [sp(32, 35), 1],
      [insideKey('corner', [25, 26, 28, 29]), 2],
    ],
  },
  tiers: {
    name: 'Tiers du Cylindre',
    short: 'Tiers',
    about: '12 numbers opposite the zero (27 to 33), 6 splits',
    parts: [
      [sp(5, 8), 1],
      [sp(10, 11), 1],
      [sp(13, 16), 1],
      [sp(23, 24), 1],
      [sp(27, 30), 1],
      [sp(33, 36), 1],
    ],
  },
  orphelins: {
    name: 'Orphelins',
    short: 'Orphelins',
    about: 'The 8 numbers left over, 5 chips',
    parts: [
      [s(1), 1],
      [sp(6, 9), 1],
      [sp(14, 17), 1],
      [sp(17, 20), 1],
      [sp(31, 34), 1],
    ],
  },
  zero: {
    name: 'Jeu Zéro',
    short: 'Zero',
    about: '7 numbers closest to the zero (12 to 15), 4 chips',
    parts: [
      [sp(0, 3), 1],
      [sp(12, 15), 1],
      [s(26), 1],
      [sp(32, 35), 1],
    ],
  },
}

for (const c of Object.values(CALL_BETS)) {
  for (const [key] of c.parts) if (!BETS.has(key)) throw new Error(`Call bet uses unknown spot ${key}`)
  c.units = c.parts.reduce((n, [, u]) => n + u, 0)
  c.numbers = [...new Set(c.parts.flatMap(([key]) => BETS.get(key).numbers))].sort((a, b) => a - b)
}

/** The bets for a named call bet at `chip` coins per unit. */
export function expandCall(id, chip) {
  return CALL_BETS[id].parts.map(([key, u]) => ({ key, amount: u * chip }))
}

/** Numbers on the wheel from `n - count` to `n + count`. */
export function neighboursOf(n, count) {
  const i = WHEEL_ORDER.indexOf(n)
  return Array.from({ length: count * 2 + 1 }, (_, k) => WHEEL_ORDER[(i - count + k + 37) % 37])
}

/** A neighbours bet: one straight-up chip on n and on each neighbour. */
export function expandNeighbours(n, count, chip) {
  return neighboursOf(n, count).map((x) => ({ key: insideKey('straight', [x]), amount: chip }))
}
