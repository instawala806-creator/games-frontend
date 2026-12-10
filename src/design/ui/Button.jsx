import { Link } from 'react-router'
import { cn } from './cn'

const base =
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-wide ' +
  'transition-[transform,box-shadow,background-color,color,opacity] duration-200 select-none ' +
  'disabled:cursor-not-allowed disabled:opacity-75 aria-disabled:cursor-not-allowed aria-disabled:opacity-75'

const variants = {
  gold:
    'text-ink-950 bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400)_55%,var(--color-gold-600))] ' +
    'shadow-glow-gold hover:brightness-110 active:translate-y-px enabled:hover:-translate-y-0.5',
  glass: 'glass text-gold-100 hover:bg-white/10 hover:text-white active:translate-y-px',
  ghost: 'text-mist hover:text-gold-200 hover:bg-white/5',
}

const sizes = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-sm',
  lg: 'h-13 px-8 text-base',
}

/**
 * One button for the whole app.
 * - `to`   renders a router Link (internal navigation)
 * - `href` renders an anchor (in-page anchors / external)
 * - otherwise renders a <button>
 */
export default function Button({ to, href, variant = 'gold', size = 'md', className, children, ...rest }) {
  const classes = cn(base, variants[variant], sizes[size], className)
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    )
  }
  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  )
}
