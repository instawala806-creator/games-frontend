// Client-side helpers for showing a round. The server decides everything;
// these only work out totals for the cards already on screen and the order
// in which newly dealt cards are animated.

const value = (name) => {
  const r = name.slice(0, -1)
  if (r === 'A') return 11
  if (r === 'J' || r === 'Q' || r === 'K') return 10
  return Number(r)
}

/** Total of the given cards and whether it is soft (an Ace still counting 11). */
export function handTotal(names) {
  let total = 0
  let aces = 0
  for (const n of names) {
    const v = value(n)
    if (v === 11) aces++
    total += v
  }
  while (total > 21 && aces) {
    total -= 10
    aces--
  }
  return { total, soft: aces > 0 }
}

/** "7/17" for a soft total that can still go either way, else "17". */
export function totalLabel(names, finished) {
  if (!names.length) return ''
  const { total, soft } = handTotal(names)
  if (names.length === 2 && total === 21) return 'BJ'
  return soft && total < 21 && !finished ? `${total - 10}/${total}` : String(total)
}

/** Every card slot in a view: player `h<hand>:<i>`, dealer `d<i>`. */
export function slotsOf(view) {
  const keys = []
  view.hands.forEach((h, i) => h.cards.forEach((_, j) => keys.push(`h${i}:${j}`)))
  view.dealer.cards.forEach((_, j) => keys.push(`d${j}`))
  return keys
}

/**
 * Works out what is already on the table and the animation steps to reach
 * `next`. With no `prev` it is a fresh deal (dealt in casino order).
 * Steps are { key } for a card arriving or { flip: true } for the hole card.
 */
export function planDeal(prev, next) {
  const steps = []
  if (!prev) {
    for (const key of ['h0:0', 'd0', 'h0:1', 'd1']) steps.push({ key })
  }
  const keep = new Set()
  next.hands.forEach((h, i) =>
    h.cards.forEach((card, j) => {
      const key = `h${i}:${j}`
      if (!prev) {
        if (j >= 2) steps.push({ key })
        return
      }
      // A hand's first card is never newly drawn (dealt at the start or moved by a split).
      if (j === 0 || prev.hands[i]?.cards[j] === card) keep.add(key)
      else steps.push({ key })
    }),
  )
  if (prev) {
    keep.add('d0')
    keep.add('d1')
  }
  const hiddenBefore = !prev || prev.dealer.cards[1] === null
  if (next.dealer.cards[1] !== null && hiddenBefore) steps.push({ flip: true })
  next.dealer.cards.forEach((_, j) => {
    if (j < 2) return
    if (prev && prev.dealer.cards[j]) keep.add(`d${j}`)
    else steps.push({ key: `d${j}` })
  })
  return { keep, steps }
}
