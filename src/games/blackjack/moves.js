import { Hand, Plus, Scissors, Square } from 'lucide-react'

export const MOVES = [
  { id: 'hit', label: 'Hit', key: 'H', icon: Plus },
  { id: 'stand', label: 'Stand', key: 'S', icon: Hand },
  { id: 'double', label: 'Double', key: 'D', icon: Square },
  { id: 'split', label: 'Split', key: 'P', icon: Scissors },
]
