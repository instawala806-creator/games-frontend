import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { LoaderCircle, Lock, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import TextField from '../../design/ui/TextField'
import PageLoader from '../../app/layout/PageLoader'

// The way in to the panel.
//
// There is no separate admin password: this is the same sign-in the floor
// uses, and the panel opens only if the account the server recognises holds
// the admin role. One identity, one place to revoke it.

export default function AdminLogin() {
  const { user, status, login } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ identifier: '', password: '' })
  const [error, setError] = useState(null)
  const [fields, setFields] = useState({})
  const [busy, setBusy] = useState(false)

  if (status === 'loading') return <PageLoader />
  if (status === 'authenticated' && user?.role === 'admin') return <Navigate to="/admin" replace />

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setFields({})
    try {
      const signedIn = await login(values)
      // The server decides this; the check here only picks the right words.
      if (signedIn?.role !== 'admin') {
        setError('That account does not have access to the admin panel.')
        return
      }
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err.message)
      setFields(err.fields ?? {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_50%_-10%,#123526,#07110d_70%)] px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-gold-300/30 bg-ink-950/60 text-gold-200">
            <ShieldCheck size={21} />
          </span>
          <h1 className="font-display text-xl font-semibold text-gold-100">Nocturne Gold</h1>
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-haze">Operations</p>
        </div>

        <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-white/10 bg-ink-950/60 p-6">
          <TextField
            label="Email or username"
            icon={User}
            autoComplete="username"
            value={values.identifier}
            onChange={set('identifier')}
            error={fields.identifier}
          />
          <TextField
            label="Password"
            type="password"
            icon={Lock}
            autoComplete="current-password"
            value={values.password}
            onChange={set('password')}
            error={fields.password}
          />
          {error && (
            <p role="alert" className="rounded-lg border border-ruby/40 bg-ruby/10 px-3 py-2 text-sm text-mist">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="grid h-12 w-full place-items-center rounded-xl bg-gold-400 font-display text-sm font-bold uppercase tracking-[0.14em] text-ink-950 transition-colors hover:bg-gold-300 disabled:opacity-60"
          >
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : 'Sign in'}
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-haze/80">
          Access is granted per account by an existing operator. Everything done in here is recorded against the
          account that did it.
        </p>
      </div>
    </main>
  )
}
