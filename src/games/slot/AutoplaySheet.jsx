import { useState } from 'react'
import { Play } from 'lucide-react'
import Sheet from '../../design/ui/Sheet'
import Button from '../../design/ui/Button'
import { formatCoins } from '../../lib/api'
import { cn } from '../../design/ui/cn'

const COUNTS = [10, 25, 50, 100]
const WIN_STOPS = [0, 10, 25, 50] // × bet; 0 = off
const LOSS_STOPS = [0, 20, 50, 100] // × bet; 0 = off

function Choice({ label, options, value, onChange, format }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-gold-100">{label}</legend>
      <div className="grid grid-cols-4 gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            aria-pressed={value === o}
            className={cn(
              'h-11 rounded-xl border text-sm font-semibold transition-colors',
              value === o ? 'border-gold-300 bg-gold-300 text-ink-950' : 'border-white/20 bg-white/5 text-white hover:bg-white/10',
            )}
          >
            {format(o)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export default function AutoplaySheet({ open, onClose, onStart, bet }) {
  const [count, setCount] = useState(25)
  const [winStop, setWinStop] = useState(0)
  const [lossStop, setLossStop] = useState(50)
  const [stopOnFree, setStopOnFree] = useState(true)

  const start = () => {
    onStart({ count, winStop: winStop * bet, lossStop: lossStop * bet, stopOnFree })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="Autoplay">
      <div className="space-y-6">
        <Choice label="Number of spins" options={COUNTS} value={count} onChange={setCount} format={(n) => n} />
        <Choice
          label="Stop when a single win reaches"
          options={WIN_STOPS}
          value={winStop}
          onChange={setWinStop}
          format={(m) => (m ? formatCoins(m * bet) : 'Off')}
        />
        <Choice
          label="Stop if balance drops by"
          options={LOSS_STOPS}
          value={lossStop}
          onChange={setLossStop}
          format={(m) => (m ? formatCoins(m * bet) : 'Off')}
        />
        <label className="flex items-center justify-between gap-4 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
          <span className="text-sm font-semibold text-white">Stop when free spins are won</span>
          <input
            type="checkbox"
            checked={stopOnFree}
            onChange={(e) => setStopOnFree(e.target.checked)}
            className="h-5 w-5 accent-[var(--color-gold-400)]"
          />
        </label>
        <p className="text-xs text-haze">
          Autoplay spins at your current bet of {formatCoins(bet)} coins and stops early if your balance runs out.
        </p>
        <Button size="lg" className="w-full" onClick={start}>
          <Play size={18} /> Start {count} spins
        </Button>
      </div>
    </Sheet>
  )
}
