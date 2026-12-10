import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContext'
import { api } from '../../lib/api'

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
    // Only a real "not signed in" answer makes the visitor a guest. If the
    // server can't be reached (restart, flaky network), keep trying instead
    // of signing the player out.
    const check = (attempt = 0) =>
      api('/auth/me', { signal: ctrl.signal })
        .then(({ user }) => {
          setUser(user)
          setStatus('authenticated')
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

  const login = useCallback(async (values) => {
    const { user } = await api('/auth/login', { method: 'POST', body: values })
    setNotice('')
    setUser(user)
    setStatus('authenticated')
    return user
  }, [])

  const register = useCallback(async (values) => {
    const { user } = await api('/auth/register', { method: 'POST', body: values })
    setNotice('')
    setUser(user)
    setStatus('authenticated')
    return user
  }, [])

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

  const value = useMemo(
    () => ({ user, status, notice, login, register, logout, logoutAll, setBalance }),
    [user, status, notice, login, register, logout, logoutAll, setBalance],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
