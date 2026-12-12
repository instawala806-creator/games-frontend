import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import AppLayout from './app/layout/AppLayout'
import LandingPage from './features/landing/LandingPage'
import RequireAuth from './features/auth/RequireAuth'

// Route-level code splitting: heavier pages (and Phaser) load on demand.
const LobbyPage = lazy(() => import('./features/lobby/LobbyPage'))
const AuthPage = lazy(() => import('./features/auth/AuthPage'))
const SlotGamePage = lazy(() => import('./games/slot/SlotGamePage'))
const RouletteGamePage = lazy(() => import('./games/roulette/RouletteGamePage'))
const BlackjackGamePage = lazy(() => import('./games/blackjack/BlackjackGamePage'))
const LiveTablePage = lazy(() => import('./games/blackjack/LiveTablePage'))
const CrashGamePage = lazy(() => import('./games/crash/CrashGamePage'))
const AccountPage = lazy(() => import('./features/account/AccountPage'))
const NotFoundPage = lazy(() => import('./features/system/NotFoundPage'))

// The admin panel is its own app: no casino chrome, and loaded only when
// somebody actually goes there.
const AdminLogin = lazy(() => import('./features/admin/AdminLogin'))
const AdminLayout = lazy(() => import('./features/admin/AdminLayout'))
const OverviewPage = lazy(() => import('./features/admin/OverviewPage'))
const PlayersPage = lazy(() => import('./features/admin/PlayersPage'))
const GamesPage = lazy(() => import('./features/admin/GamesPage'))
const RoundsPage = lazy(() => import('./features/admin/RoundsPage'))
const ActivityPage = lazy(() => import('./features/admin/ActivityPage'))
const WithdrawalsPage = lazy(() => import('./features/admin/WithdrawalsPage'))

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<LandingPage />} />
        <Route path="lobby" element={<LobbyPage />} />
        <Route path="login" element={<AuthPage key="login" mode="login" />} />
        <Route path="register" element={<AuthPage key="register" mode="register" />} />
        <Route
          path="play/slot"
          element={
            <RequireAuth>
              <SlotGamePage />
            </RequireAuth>
          }
        />
        <Route
          path="play/roulette"
          element={
            <RequireAuth>
              <RouletteGamePage />
            </RequireAuth>
          }
        />
        <Route
          path="play/blackjack"
          element={
            <RequireAuth>
              <LiveTablePage />
            </RequireAuth>
          }
        />
        <Route
          path="play/blackjack/solo"
          element={
            <RequireAuth>
              <BlackjackGamePage />
            </RequireAuth>
          }
        />
        <Route
          path="play/crash"
          element={
            <RequireAuth>
              <CrashGamePage />
            </RequireAuth>
          }
        />
        <Route
          path="account"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="admin/login" element={<AdminLogin />} />
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="games" element={<GamesPage />} />
        <Route path="rounds" element={<RoundsPage />} />
        <Route path="activity" element={<ActivityPage />} />
        <Route path="withdrawals" element={<WithdrawalsPage />} />
      </Route>
    </Routes>
  )
}
