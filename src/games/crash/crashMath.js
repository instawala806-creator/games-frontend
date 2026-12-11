// The climb, exactly as the server computes it.
//
// These three functions are a deliberate copy of the server's engine. The
// server sends the moment a round took off and the growth rate it is using;
// every client then draws the same curve from the same formula, so the number
// on screen is the number the server would pay — no stream of positions to
// trust, and nothing to fall behind.
//
// Multipliers are integer hundredths everywhere: 247 means 2.47×.

export const ONE = 100

export function multiplierAt(elapsedMs, growthRate) {
  if (elapsedMs <= 0) return ONE
  return Math.max(ONE, Math.floor(ONE * Math.exp((growthRate * elapsedMs) / 1000)))
}

export function timeForMultiplier(multiplier, growthRate) {
  if (multiplier <= ONE) return 0
  return Math.ceil((1000 * Math.log(multiplier / ONE)) / growthRate)
}

export function payoutFor(stake, multiplier, maxProfit) {
  const gross = Math.floor((stake * multiplier) / ONE)
  return Math.min(gross, stake + maxProfit)
}

/** 247 -> "2.47". The one place a multiplier becomes text. */
export const formatMultiplier = (hundredths) => ((hundredths ?? 0) / ONE).toFixed(2)

/** "2.47" or "2,47" or "2.47x" -> 247, or null if it isn't a multiplier. */
export function parseMultiplier(text) {
  const n = Number.parseFloat(String(text).replace(',', '.').replace(/[×x]\s*$/i, ''))
  if (!Number.isFinite(n)) return null
  return Math.round(n * ONE)
}

/** How a crash point is coloured in the history strip, low to high. */
export function bandOf(multiplier) {
  if (multiplier < 200) return 'low'
  if (multiplier < 1000) return 'mid'
  return 'high'
}
