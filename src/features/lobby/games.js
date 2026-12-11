// Lobby catalogue: presentation data only. Whether a game is playable comes
// from GET /api/games (see useGames.js); `status` here is the offline fallback.
//
// status: 'available'   -> playable, links to /play/:id
//         'coming-soon' -> shown, but cannot be launched yet
//         'maintenance' -> temporarily closed by an admin

export const CATEGORIES = [
  { id: 'all', label: 'All games' },
  { id: 'slots', label: 'Slots' },
  { id: 'table', label: 'Table games' },
  { id: 'crash', label: 'Crash' },
]

export const GAMES = [
  {
    id: 'slot',
    name: 'Starlit Sevens',
    category: 'slots',
    art: 'slot',
    accent: 'pink',
    tagline: 'Five reels of midnight sparkle.',
    description: '5 reels, 3 rows and 10 paylines with wilds and a free-spins round.',
    tags: ['5 × 3', '10 lines', 'Free spins'],
    status: 'coming-soon',
  },
  {
    id: 'roulette',
    name: 'Velvet Wheel',
    category: 'table',
    art: 'roulette',
    accent: 'violet',
    tagline: 'One ball. Thirty-seven pockets.',
    description: 'Single-zero European roulette with every inside and outside bet, live stats and rebet.',
    tags: ['Single zero', 'Pays up to 35:1', '97.3% RTP'],
    status: 'coming-soon',
  },
  {
    id: 'blackjack',
    name: 'Twenty-One Noir',
    category: 'table',
    art: 'blackjack',
    accent: 'gold',
    tagline: 'Beat the dealer without going bust.',
    description: 'Six-deck blackjack with split, double and insurance, plus Perfect Pairs and 21+3 side bets.',
    tags: ['Blackjack pays 3:2', 'Dealer stands on 17', 'Side bets'],
    status: 'available',
  },
  {
    id: 'crash',
    name: 'Brass Ascent',
    category: 'crash',
    art: 'aviator',
    accent: 'sky',
    tagline: 'Cash out before the climb ends.',
    description: 'One shared climb, everyone on the same round. Take the payout while the plane is still flying — once it leaves, the round is gone.',
    tags: ['Live multiplier', 'Auto cash-out', 'Provably fair'],
    status: 'available',
  },
]
