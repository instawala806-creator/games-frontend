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
const AccountPage = lazy(() => import('./features/account/AccountPage'))
const NotFoundPage = lazy(() => import('./features/system/NotFoundPage'))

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
          path="account"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
