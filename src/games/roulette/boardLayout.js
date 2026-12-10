// Geometry of the betting table, in "cells". Defined once in the classic
// horizontal layout (14 × 5) and transposed for the phone layout (5 × 14),
// where 0 sits on top, numbers run down in rows of 1-2-3 and the outside
// bets sit on the left.
import { BETS, insideKey } from './rules'

export const H = { w: 14, h: 5 }
export const V = { w: 5, h: 14 }

const numberCell = (n) => ({ x: 1 + Math.floor((n - 1) / 3), y: 2 - ((n - 1) % 3) })

/** Boxes you can click that are drawn as table areas (numbers and outside bets). */
function buildAreas() {
  const areas = [{ key: 'straight:0', label: '0', x: 0, y: 0, w: 1, h: 3, kind: 'zero', numbers: [0] }]
  for (let n = 1; n <= 36; n++) {
    const { x, y } = numberCell(n)
    areas.push({ key: `straight:${n}`, label: String(n), x, y, w: 1, h: 1, kind: 'number', numbers: [n] })
  }
  for (const c of [1, 2, 3]) areas.push({ key: `column:${c}`, label: '2:1', x: 13, y: 3 - c, w: 1, h: 1, kind: 'column' })
  ;['1st 12', '2nd 12', '3rd 12'].forEach((label, i) => areas.push({ key: `dozen:${i + 1}`, label, x: 1 + i * 4, y: 3, w: 4, h: 1, kind: 'dozen' }))
  ;[
    ['low', '1–18'],
    ['even', 'Even'],
    ['red', ''],
    ['black', ''],
    ['odd', 'Odd'],
    ['high', '19–36'],
  ].forEach(([key, label], i) => areas.push({ key, label, x: 1 + i * 2, y: 4, w: 2, h: 1, kind: key === 'red' || key === 'black' ? key : 'outside' }))
  return areas.map((a) => ({ ...a, numbers: a.numbers ?? BETS.get(a.key).numbers }))
}

/** Small invisible hit zones on lines and corners for split/street/corner/line bets. */
function buildSpots() {
  const spots = []
  const T = 0.34 // thickness of a hit zone, in cells
  const add = (type, numbers, cx, cy, w, h) => {
    const key = insideKey(type, numbers)
    if (!BETS.has(key)) throw new Error(`bad spot ${key}`)
    spots.push({ key, cx, cy, w, h, numbers: BETS.get(key).numbers })
  }
  for (let n = 1; n <= 36; n++) {
    const { x, y } = numberCell(n)
    if (n <= 33) add('split', [n, n + 3], x + 1, y + 0.5, T, 0.62)
    if (n % 3 !== 0) add('split', [n, n + 1], x + 0.5, y, 0.62, T)
    if (n % 3 === 1) {
      add('street', [n, n + 1, n + 2], x + 0.5, 3, 0.62, T)
      if (n <= 31) add('line', [n, n + 1, n + 2, n + 3, n + 4, n + 5], x + 1, 3, T, T)
    }
    if (n % 3 !== 0 && n <= 32) add('corner', [n, n + 1, n + 3, n + 4], x + 1, y, T, T)
  }
  add('split', [0, 1], 1, 2.5, T, 0.62)
  add('split', [0, 2], 1, 1.5, T, 0.62)
  add('split', [0, 3], 1, 0.5, T, 0.62)
  add('trio', [0, 1, 2], 1, 2, T, T)
  add('trio', [0, 2, 3], 1, 1, T, T)
  add('basket', [0, 1, 2, 3], 1, 3, T, T)
  return spots
}

export const AREAS = buildAreas()
export const SPOTS = buildSpots()

// Transpose horizontal coordinates for the vertical (phone) table.
export function rectFor(a, vertical) {
  return vertical ? { x: H.h - (a.y + a.h), y: a.x, w: a.h, h: a.w } : { x: a.x, y: a.y, w: a.w, h: a.h }
}
export function spotRect(s, vertical) {
  const { cx, cy, w, h } = vertical ? { cx: H.h - s.cy, cy: s.cx, w: s.h, h: s.w } : s
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

/** Where a bet's chip is drawn (centre of its area or spot). */
export function chipCentre(key, vertical) {
  const area = AREAS.find((a) => a.key === key)
  if (area) {
    const r = rectFor(area, vertical)
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 }
  }
  const spot = SPOTS.find((s) => s.key === key)
  const r = spotRect(spot, vertical)
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 }
}

const TYPE_LABEL = {
  straight: 'Straight up',
  split: 'Split',
  street: 'Street',
  trio: 'Trio',
  corner: 'Corner',
  basket: 'First four',
  line: 'Six line',
  dozen: 'Dozen',
  column: 'Column',
  red: 'Red',
  black: 'Black',
  odd: 'Odd',
  even: 'Even',
  low: '1–18',
  high: '19–36',
}

export function describeBet(key) {
  const def = BETS.get(key)
  if (!def) return key
  const nums = ['straight', 'split', 'street', 'trio', 'corner', 'basket', 'line'].includes(def.type) ? ` ${def.numbers.join('-')}` : ''
  const extra = def.type === 'dozen' || def.type === 'column' ? ` ${key.split(':')[1]}` : ''
  return `${TYPE_LABEL[def.type]}${nums}${extra} · pays ${def.payout}:1`
}
export { TYPE_LABEL }
