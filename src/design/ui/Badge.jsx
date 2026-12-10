import { cn } from './cn'

const tones = {
  gold: 'border-gold-200 bg-gold-300 text-ink-950 shadow-glow-gold',
  violet: 'border-white/70 bg-white text-plum-700',
  pink: 'border-white/40 bg-neon-pink text-white',
  muted: 'border-white/25 bg-ink-950/45 text-white',
}

export default function Badge({ tone = 'gold', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
