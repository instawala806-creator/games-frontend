// Auto play, one slot at a time.
//
// The rules live here as plain functions over plain data: nothing in this
// file talks to the server, draws anything, or keeps its own clock. The page
// feeds it each round's result and it answers two questions — does the next
// round get a bet, and at what stake. That keeps the part a player trusts
// with their coins small enough to read in one sitting.
//
// Every bet an auto run places still goes through the same server call a
// hand-placed bet does, and is still checked against the same limits. Auto
// play can lose a player's coins faster; it can never lose them differently.

/** A run that has never been started. */
export const IDLE_RUN = null

export const DEFAULT_RULES = {
  rounds: 10, // 0 means "until I stop it"
  onWin: 'reset', // reset | keep | grow
  onWinPct: 100,
  onLoss: 'keep', // keep | reset | grow
  onLossPct: 100,
  stopWin: null, // stop once the run is this far ahead
  stopLoss: null, // stop once the run is this far behind
  stopSingle: null, // stop after any single payout this large
}

export const STAKE_RULES = [
  { id: 'reset', label: 'Back to base' },
  { id: 'keep', label: 'Keep the same' },
  { id: 'grow', label: 'Increase by' },
]

/** Starts a run: the stake on screen becomes the base every rule works from. */
export function startRun(rules, baseStake) {
  return {
    rules,
    baseStake,
    stake: baseStake,
    left: rules.rounds > 0 ? rules.rounds : Infinity,
    net: 0,
    played: 0,
  }
}

/** Applies one rule to a stake, keeping it inside the table's limits. */
function applyRule(run, kind, pct) {
  if (kind === 'reset') return run.baseStake
  if (kind === 'grow') return Math.round(run.stake * (1 + pct / 100))
  return run.stake
}

/**
 * Folds one finished round into a run.
 *
 * Returns the run as it now stands and, when it is over, why. A run that has
 * stopped is never silently restarted: the player has to say so again.
 */
export function afterRound(run, { stake, payout }, { minBet, maxBet, balance }) {
  if (!run) return { run: null, stopped: null }
  const won = payout > stake
  const net = run.net + (payout - stake)
  const played = run.played + 1
  const left = run.left - 1

  const r = run.rules
  const raw = won ? applyRule(run, r.onWin, r.onWinPct) : applyRule(run, r.onLoss, r.onLossPct)
  const stakeNext = Math.min(maxBet, Math.max(minBet, raw))
  const next = { ...run, stake: stakeNext, net, played, left }

  // Reasons to stop, in the order a player would read them.
  if (r.stopSingle != null && payout >= r.stopSingle) {
    return { run: null, stopped: `Auto play stopped: a round paid ${payout} coins.` }
  }
  if (r.stopWin != null && net >= r.stopWin) {
    return { run: null, stopped: `Auto play stopped: the run is ${net} coins ahead.` }
  }
  if (r.stopLoss != null && -net >= r.stopLoss) {
    return { run: null, stopped: `Auto play stopped: the run is ${-net} coins behind.` }
  }
  if (left <= 0) return { run: null, stopped: `Auto play finished its ${played} rounds.` }
  if (stakeNext > balance) {
    return { run: null, stopped: 'Auto play stopped: not enough coins for the next stake.' }
  }
  return { run: next, stopped: null }
}

/** Whether this run should put a bet on the round that is opening now. */
export function shouldBet(run, { balance }) {
  return !!run && run.left > 0 && run.stake <= balance
}

/** A one-line description of where a run has got to. */
export function runSummary(run) {
  if (!run) return null
  const rounds = run.left === Infinity ? 'until you stop' : `${run.left} to go`
  const net = run.net === 0 ? 'even' : run.net > 0 ? `+${run.net}` : `${run.net}`
  return `${rounds} · ${net}`
}
