import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import { api } from '../../lib/api'
import { withVisitor } from '../../lib/fingerprint'
import { signInWithPasskey } from '../../lib/passkeys'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading') // loading | authenticated | guest
  const [notice, setNotice] = useState('') // why the player was signed out, if not by choice

  useEffect(() => {
    const onEnded = (e) => {
      setUser(null)
      setStatus('guest')
      setNotice(e.detail || 'Your session has ended. Please sign in again.')
    }
    window.addEventListener('ng:session-ended', onEnded)
    return () => window.removeEventListener('ng:session-ended', onEnded)
  }, [])

  useEffect(() => {
    const ctrl = new AbortController()
    let timer = null
    // Asking who is signed in, if anybody. This one answers for a guest as
    // readily as for a player, so arriving signed out is not a refusal.
    // Only a real answer settles it: if the server can't be reached
    // (restart, flaky network), keep trying instead of signing them out.
    const check = (attempt = 0) =>
      api('/auth/session', { signal: ctrl.signal })
        .then(({ user }) => {
          setUser(user)
          setStatus(user ? 'authenticated' : 'guest')
        })
        .catch((err) => {
          if (err?.name === 'AbortError') return
          const transient = err?.code === 'NETWORK' || err?.status >= 500
          if (transient && attempt < 6) {
            timer = setTimeout(() => check(attempt + 1), Math.min(8000, 1000 * 2 ** attempt))
            return
          }
          setUser(null)
          setStatus('guest')
        })
    check()
    return () => {
      ctrl.abort()
      clearTimeout(timer)
    }
  }, [])

  const arrive = useCallback((next) => {
    setNotice('')
    setUser(next)
    setStatus('authenticated')
    return next
  }, [])

  /**
   * The password step. It does not always end in a session: a browser this
   * account has never used is answered with `step: 'verify'` and a code,
   * which the page then collects. Either way the caller gets one object and
   * decides what to show.
   */
  const login = useCallback(
    async (values) => {
      const res = await api('/auth/login', { method: 'POST', body: await withVisitor(values) })
      if (res?.step === 'verify') return res
      return { user: arrive(res.user) }
    },
    [arrive],
  )

  /** The code that a sign-in from a new browser asked for. */
  const confirmLogin = useCallback(
    async ({ challengeToken, code }) => {
      const { user } = await api('/auth/login/verify', { method: 'POST', body: await withVisitor({ challengeToken, code }) })
      return arrive(user)
    },
    [arrive],
  )

  /** The fingerprint, face or screen lock on the player's own device. */
  const loginWithPasskey = useCallback(async () => arrive(await signInWithPasskey(await withVisitor())), [arrive])

  // Each field on the sign-up form is confirmed where it is typed, and the
  // page holds the notes that come back. This is the finish: the form, both
  // notes, and the session that arrives with the new account.
  const signup = useCallback(
    async (form) => arrive((await api('/auth/signup', { method: 'POST', body: await withVisitor(form) })).user),
    [arrive],
  )

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
      setStatus('guest')
    }
  }, [])

  const logoutAll = useCallback(async () => {
    await api('/auth/logout-all', { method: 'POST' })
    setUser(null)
    setStatus('guest')
  }, [])

  // Games report the server-confirmed balance after each round.
  const setBalance = useCallback((balance) => {
    setUser((u) => (u ? { ...u, balance } : u))
  }, [])

  /** The account page confirms an address or a number and hands back the user. */
  const refreshUser = useCallback((next) => setUser(next), [])

  const value = useMemo(
    () => ({
      user,
      status,
      notice,
      login,
      confirmLogin,
      loginWithPasskey,
      signup,
      logout,
      logoutAll,
      setBalance,
      refreshUser,
    }),
    [user, status, notice, login, confirmLogin, loginWithPasskey, signup, logout, logoutAll, setBalance, refreshUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
