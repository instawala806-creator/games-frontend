import { useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { Activity, ChartColumn, Dices, LogOut, Menu, ShieldCheck, Users, X, Banknote } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import PageLoader from '../../app/layout/PageLoader'
import { cn } from '../../design/ui/cn'

// The panel's frame, and the gate in front of it.
//
// The gate here only decides what to draw: every admin route is checked
// again on the server for each request, so a browser that got past this
// still cannot read or change a thing.

const NAV = [
  { to: '/admin', end: true, label: 'Overview', icon: ChartColumn },
  { to: '/admin/players', label: 'Players', icon: Users },
  { to: '/admin/games', label: 'Games', icon: Dices },
  { to: '/admin/rounds', label: 'Rounds', icon: Activity },
  { to: '/admin/activity', label: 'Activity', icon: ShieldCheck },
  { to: '/admin/withdrawals', label: 'Withdrawals', icon: Banknote },
]

function Nav({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Admin sections">
      {NAV.map(({ to, end, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
              isActive ? 'bg-gold-400/12 text-gold-100' : 'text-haze hover:bg-white/5 hover:text-mist',
            )
          }
        >
          <Icon size={16} /> {label}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AdminLayout() {
  const { user, status, logout } = useAuth()
  const location = useLocation()
  const [menu, setMenu] = useState(false)

  if (status === 'loading') return <PageLoader />
  if (status !== 'authenticated') return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (user?.role !== 'admin') return <Navigate to="/" replace />

  return (
    <div className="min-h-dvh bg-[linear-gradient(180deg,#0c241b,#07110d)] text-mist">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-ink-950/90 px-3 backdrop-blur-xl sm:px-5">
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-label={menu ? 'Close the menu' : 'Open the menu'}
          aria-expanded={menu}
          className="grid h-9 w-9 place-items-center rounded-lg text-haze hover:bg-white/8 hover:text-mist lg:hidden"
        >
          {menu ? <X size={18} /> : <Menu size={18} />}
        </button>
        <span className="flex items-center gap-2 font-display text-sm font-semibold text-gold-100">
          <ShieldCheck size={16} className="text-gold-300" /> Nocturne Gold
          <span className="hidden text-[10px] font-bold uppercase tracking-[0.24em] text-haze sm:inline">Operations</span>
        </span>
        <span className="ml-auto flex items-center gap-3 text-xs">
          <span className="hidden text-haze sm:inline">
            Signed in as <strong className="font-semibold text-mist">{user.username}</strong>
          </span>
          <a href="/" className="rounded-lg border border-white/12 px-2.5 py-1.5 font-semibold text-haze hover:text-mist">
            Floor
          </a>
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-1.5 rounded-lg border border-white/12 px-2.5 py-1.5 font-semibold text-haze hover:border-ruby/50 hover:text-mist"
          >
            <LogOut size={14} /> <span className="hidden sm:inline">Sign out</span>
          </button>
        </span>
      </header>

      <div className="mx-auto flex max-w-[90rem]">
        <aside className="hidden w-52 shrink-0 border-r border-white/8 lg:block">
          <div className="sticky top-14">
            <Nav />
          </div>
        </aside>

        {menu && (
          <div className="fixed inset-0 top-14 z-20 lg:hidden">
            <button type="button" aria-label="Close the menu" onClick={() => setMenu(false)} className="absolute inset-0 bg-ink-950/70" />
            <div className="relative w-56 border-r border-white/10 bg-ink-950 shadow-2xl">
              <Nav onNavigate={() => setMenu(false)} />
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 p-3 sm:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
