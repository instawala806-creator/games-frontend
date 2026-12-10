import { Check, X } from 'lucide-react'
import { passwordChecks, passwordScore, SCORE_LABELS } from './passwordStrength'
import { cn } from '../../design/ui/cn'

const COLORS = ['bg-white/15', 'bg-neon-pink', 'bg-neon-pink', 'bg-gold-300', 'bg-neon-lime', 'bg-neon-lime']

export default function PasswordMeter({ password, username, email }) {
  const score = passwordScore(password, { username, email })
  const checks = passwordChecks(password, { username, email })
  return (
    <div className="mt-1" aria-live="polite">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-5 gap-1" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-colors', i <= score ? COLORS[score] : 'bg-white/15')} />
          ))}
        </div>
        <span className="w-20 text-right text-xs font-semibold text-white/85">{SCORE_LABELS[score]}</span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {checks.map((c) => (
          <li key={c.label} className={cn('flex items-center gap-1.5 text-xs', c.ok ? 'text-neon-lime' : 'text-haze')}>
            {c.ok ? <Check size={13} /> : <X size={13} />} {c.label}
          </li>
        ))}
      </ul>
    </div>
  )
}
