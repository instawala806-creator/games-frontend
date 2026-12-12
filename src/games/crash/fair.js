// Checking a round yourself, in your own browser.
//
// The server publishes one commitment before the first round and then hands
// out each round's seed as the round ends. These helpers redo the server's
// work with the browser's own crypto, so nothing here has to be taken on
// trust: if the numbers below disagree with what you were shown, the round
// was not what the house said it was.

const enc = new TextEncoder()
const hex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function sha256(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

async function hmacSha256(key, message) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(message)))
}

/**
 * The crash point a seed produces, in hundredths. Same formula as the server:
 * 52 bits of HMAC-SHA256(salt, seed) give a uniform u, and the point is
 * floor(100 · (1 − houseEdge) / (1 − u)), never below 1.00×.
 */
export async function crashPointFrom(seed, salt, houseEdge) {
  const mac = await hmacSha256(salt, seed)
  const u = Number.parseInt(mac.slice(0, 13), 16) / 2 ** 52
  return Math.max(100, Math.floor((100 * (1 - houseEdge)) / (1 - u)))
}

/**
 * Re-derives one round. `previousSeed` is the seed of the round before it —
 * hashing this round's seed must give exactly that, which is what ties the
 * whole chain back to the commitment published before anyone had bet.
 */
export async function verifyRound({ seed, previousSeed, salt, houseEdge, crashPoint }) {
  const derived = await crashPointFrom(seed, salt, houseEdge)
  const hash = await sha256(seed)
  return {
    derived,
    hash,
    crashMatches: derived === crashPoint,
    chainMatches: previousSeed == null ? null : hash === previousSeed,
  }
}

/**
 * Walks a run of consecutive rounds, newest first, and reports the first
 * thing that does not add up. Rounds come from GET /games/crash/rounds.
 *
 * A chain is finite. When one is played out the house commits to the next
 * and publishes its commitment before its first round, so two rounds either
 * side of that change are not links in one chain and must not be checked as
 * though they were. Every other round still has to hash into the one before.
 */
export async function auditRounds(rounds, salt, houseEdge) {
  const checked = []
  for (let i = 0; i < rounds.length; i++) {
    const r = rounds[i]
    const next = rounds[i + 1] // the round before it in time
    const linked = next?.roundNo === r.roundNo - 1 && (next.commitment ?? null) === (r.commitment ?? null)
    const result = await verifyRound({
      seed: r.seed,
      previousSeed: linked ? next.seed : null,
      salt,
      houseEdge,
      crashPoint: r.crashPoint,
    })
    checked.push({ ...r, ...result })
  }
  return {
    rounds: checked,
    ok: checked.every((r) => r.crashMatches && r.chainMatches !== false),
    linked: checked.filter((r) => r.chainMatches === true).length,
  }
}
