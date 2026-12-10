import { cn } from '../../design/ui/cn'

// Casino chip. Colour follows the denomination, the way a real rack is laid
// out: ivory, red, green, aubergine, brass, then walnut for the big one.
const STYLES = [
  { min: 5000, bg: '#3a2a1c', edge: '#d9b873', text: '#f7edd6' },
  { min: 1000, bg: '#c08e3c', edge: '#f7edd6', text: '#2a1a10' },
  { min: 500, bg: '#5e3b63', edge: '#dccbe2', text: '#ffffff' },
  { min: 100, bg: '#1e7a4f', edge: '#c6e8d6', text: '#ffffff' },
  { min: 50, bg: '#b3303e', edge: '#efc9cd', text: '#ffffff' },
  { min: 0, bg: '#e8e2d2', edge: '#ffffff', text: '#2a1a10' },
]
const chipStyle = (v) => STYLES.find((s) => v >= s.min)

function shortCoins(v) {
  if (v >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`
  if (v >= 1000) return `${+(v / 1000).toFixed(v % 1000 ? 1 : 0)}K`
  return String(v)
}

export default function Chip({ value, size = 40, className, selected, style }) {
  const s = chipStyle(value)
  return (
    <span
      className={cn('relative grid shrink-0 place-items-center rounded-full font-extrabold tabular-nums', selected && 'ring-4 ring-gold-300 ring-offset-2 ring-offset-ink-900', className)}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, size * (shortCoins(value).length > 3 ? 0.27 : 0.32)),
        color: s.text,
        background: `radial-gradient(circle at 50% 50%, ${s.bg} 0 52%, ${s.edge} 52% 58%, ${s.bg} 58% 100%)`,
        boxShadow: `inset 0 0 0 ${Math.max(2, size * 0.07)}px ${s.edge}, 0 ${size * 0.06}px ${size * 0.15}px rgb(4 14 10 / 0.55)`,
        backgroundImage: `repeating-conic-gradient(${s.edge} 0 12deg, ${s.bg} 12deg 45deg), radial-gradient(circle, ${s.bg} 0 60%, transparent 61%)`,
        backgroundBlendMode: 'normal',
        ...style,
      }}
    >
      <span
        className="grid place-items-center rounded-full"
        style={{ width: size * 0.66, height: size * 0.66, background: s.bg, boxShadow: `0 0 0 ${Math.max(1, size * 0.03)}px ${s.edge}` }}
      >
        {shortCoins(value)}
      </span>
    </span>
  )
}
