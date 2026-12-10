import { NavLink } from 'react-router'
import { motion } from 'motion/react'
import { Gamepad2, House, Sparkles, UserRound } from 'lucide-react'
import { useAuth } from '../../features/auth/useAuth'
import { cn } from '../../design/ui/cn'

// App-style tab bar for phones. The centre button jumps straight into the slot.
export default function BottomNav() {
  const { status } = useAuth()
  const items = [
    { to: '/', label: 'Home', icon: House, end: true },
    { to: '/lobby', label: 'Games', icon: Gamepad2 },
    { to: '/play/slot', label: 'Play', icon: Sparkles, primary: true },
    { to: status === 'authenticated' ? '/account' : '/login', label: status === 'authenticated' ? 'Account' : 'Sign in', icon: UserRound },
  ]
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/15 bg-ink-900/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-4">
        {items.map(({ to, label, icon: Icon, end, primary }) => (
          <li key={label}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('relative flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold', isActive ? 'text-gold-200' : 'text-white/70')
              }
            >
              {({ isActive }) => (
                <>
                  {primary ? (
                    <span className="-mt-7 grid h-14 w-14 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,var(--color-gold-100),var(--color-gold-300)_45%,var(--color-gold-600))] text-ink-950 shadow-[0_0_0_4px_var(--color-ink-900),0_0_22px_rgb(217_184_115/0.55)]">
                      <Icon size={24} />
                    </span>
                  ) : (
                    <Icon size={22} />
                  )}
                  {label}
                  {isActive && !primary && (
                    <motion.span layoutId="tab-dot" className="absolute top-1.5 h-1 w-6 rounded-full bg-gold-300" />
                  )}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
