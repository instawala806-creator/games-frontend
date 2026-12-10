// Shapes one round's money into the result <RoundResult> shows.

/** Turns coins in and coins out into a result for this component. */
export function roundResult({ id, stake, paid, detail, label }) {
  const net = paid - stake
  const kind = net > 0 ? 'win' : net < 0 ? 'lose' : 'push'
  return { id, kind, net: Math.abs(net), stake, paid, detail, label }
}
