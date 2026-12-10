import { cn } from '../../design/ui/cn'

// Casino chip. Colour follows the denomination.
const STYLES = [
  { min: 5000, bg: '#ff8a3d', edge: '#ffd9bd', text: '#2b1696' },
  { min: 1000, bg: '#e4b246', edge: '#fff3d1', text: '#2b1696' },
  { min: 500, bg: '#8a4dff', edge: '#e2d1ff', text: '#ffffff' },
  { min: 100, bg: '#1fbf7a', edge: '#c8ffe6', text: '#ffffff' },
  { min: 50, bg: '#ff4fb4', edge: '#ffd1ea', text: '#ffffff' },
  { min: 0, bg: '#2aa9e0', edge: '#d3f3ff', text: '#ffffff' },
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
        boxShadow: `inset 0 0 0 ${Math.max(2, size * 0.07)}px ${s.edge}, 0 ${size * 0.06}px ${size * 0.15}px rgb(20 8 70 / 0.55)`,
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
