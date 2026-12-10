import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { Coins, LogOut, UserRound } from 'lucide-react'
import Logo from '../../design/ui/Logo'
import Button from '../../design/ui/Button'
import { cn } from '../../design/ui/cn'
import { useAuth } from '../../features/auth/useAuth'
import { formatCoins } from '../../lib/api'

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/lobby', label: 'Lobby' },
  { to: '/account', label: 'Account', auth: true },
]

function navClass({ isActive }) {
  return cn(
    'relative rounded-full px-4 py-2 text-sm font-medium transition-colors',
    isActive ? 'text-gold-200' : 'text-haze hover:text-white',
  )
}

function BalanceChip({ balance }) {
  return (
    <div
      className="flex items-center gap-2 rounded-full border border-gold-300/50 bg-ink-950/40 py-1.5 pl-2 pr-4"
      aria-label={`Balance: ${formatCoins(balance)} coins`}
    >
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[linear-gradient(160deg,var(--color-gold-200),var(--color-gold-500))] text-ink-950">
        <Coins size={15} />
      </span>
      <motion.span
        key={balance}
        initial={{ opacity: 0.4, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className="font-semibold tabular-nums text-gold-100"
      >
        {formatCoins(balance)}
      </motion.span>
    </div>
  )
}

export default function Header({ className }) {
  const [scrolled, setScrolled] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, status, logout } = useAuth()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])


  const onLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
        className,
        scrolled ? 'border-b border-gold-300/20 bg-ink-950/95 shadow-[0_10px_30px_-18px_rgb(4_14_10/0.9)] backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top)] sm:px-8 md:h-18">
        <Logo />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV.filter((item) => !item.auth || status === 'authenticated').map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
              {({ isActive }) => (
                <>
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-4 -bottom-0.5 h-px bg-gradient-to-r from-transparent via-gold-300 to-transparent"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {status === 'authenticated' && (
            <Link to="/account" aria-label="Account" className="rounded-full">
              <BalanceChip balance={user.balance} />
            </Link>
          )}
          {status === 'guest' && (
            <Button to="/login" size="sm" className="md:hidden" state={{ from: pathname }}>
              <UserRound size={15} /> Sign in
            </Button>
          )}
          <div className="hidden items-center gap-2 md:flex">
            {status === 'authenticated' && (
              <>
                <span className="max-w-32 truncate text-sm font-medium text-white" title={user.username}>
                  {user.username}
                </span>
                <Button variant="ghost" size="sm" onClick={onLogout} aria-label="Sign out">
                  <LogOut size={16} />
                </Button>
              </>
            )}
            {status === 'guest' && (
              <>
                <Button to="/login" variant="ghost" size="sm" state={{ from: pathname }}>
                  Sign in
                </Button>
                <Button to="/register" size="sm" state={{ from: pathname }}>
                  Create account
                </Button>
              </>
            )}
          </div>

        </div>
      </div>

    </header>
  )
}
