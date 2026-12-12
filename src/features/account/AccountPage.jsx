import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Coins, Fingerprint, Gift, LoaderCircle, LogOut, MonitorSmartphone, ShieldCheck, Wallet } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { api, formatCoins } from '../../lib/api'
import Button from '../../design/ui/Button'
import TextField from '../../design/ui/TextField'
import PasswordMeter from '../auth/PasswordMeter'
import IdentityTab from './IdentityTab'
import { cn } from '../../design/ui/cn'

const TABS = [
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'identity', label: 'Identity', icon: Fingerprint },
  { id: 'security', label: 'Security', icon: ShieldCheck },
]
const TYPE = {
  signup_bonus: { label: 'Welcome coins', icon: Gift },
  bet: { label: 'Bet', icon: ArrowUpRight },
  win: { label: 'Win', icon: ArrowDownLeft },
  refund: { label: 'Refund', icon: ArrowDownLeft },
  admin_adjust: { label: 'Adjustment', icon: Coins },
}
const GAME_NAMES = { slot: 'Starlit Sevens', roulette: 'Roulette', blackjack: 'Blackjack' }
const dateTime = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

function WalletTab() {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const loading = data?.page !== page

  useEffect(() => {
    let alive = true
    api(`/wallet?page=${page}&limit=15`)
      .then((d) => alive && (setData(d), setError('')))
      .catch((e) => alive && setError(e.message))
    return () => {
      alive = false
    }
  }, [page])

  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1
  if (error) return <p className="rounded-xl bg-ruby/15 p-4 text-sm text-white">{error}</p>
  return (
    <div>
      {loading && !data ? (
        <p className="flex items-center gap-2 py-8 text-sm text-haze">
          <LoaderCircle size={16} className="animate-spin" /> Loading activity…
        </p>
      ) : data.transactions.length === 0 ? (
        <p className="py-8 text-sm text-haze">No activity yet.</p>
      ) : (
        <ul className={cn('divide-y divide-white/10 transition-opacity', loading && 'opacity-50')}>
          {data.transactions.map((t) => {
            const meta = TYPE[t.type] ?? { label: t.type, icon: Coins }
            const Icon = meta.icon
            const positive = t.amount > 0
            return (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                    positive ? 'bg-jade/15 text-jade' : 'bg-white/10 text-white/80',
                  )}
                >
                  <Icon size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {meta.label}
                    {t.gameId && <span className="font-normal text-haze"> · {GAME_NAMES[t.gameId] ?? t.gameId}</span>}
                  </p>
                  <p className="text-xs text-haze">{dateTime(t.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className={cn('text-sm font-bold tabular-nums', positive ? 'text-jade' : 'text-white')}>
                    {positive ? '+' : ''}
                    {formatCoins(t.amount)}
                  </p>
                  <p className="text-xs tabular-nums text-haze">{formatCoins(t.balanceAfter)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button variant="glass" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
            Newer
          </Button>
          <span className="text-xs text-haze">
            Page {page} of {pages}
          </span>
          <Button variant="glass" size="sm" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)}>
            Older
          </Button>
        </div>
      )}
    </div>
  )
}

function SecurityTab() {
  const { user, logoutAll } = useAuth()
  const navigate = useNavigate()
  const [values, setValues] = useState({ currentPassword: '', newPassword: '' })
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const [busyAll, setBusyAll] = useState(false)

  const onChange = (e) => {
    setValues((v) => ({ ...v, [e.target.name]: e.target.value }))
    setErrors((er) => ({ ...er, [e.target.name]: undefined }))
    setMsg(null)
  }
  const submit = async (e) => {
    e.preventDefault()
    if (!values.currentPassword) return setErrors({ currentPassword: 'Enter your current password.' })
    setBusy(true)
    setMsg(null)
    try {
      await api('/auth/change-password', { method: 'POST', body: values })
      setValues({ currentPassword: '', newPassword: '' })
      setMsg({ ok: true, text: 'Password changed. Other devices have been signed out.' })
    } catch (err) {
      if (err.code === 'WRONG_PASSWORD') setErrors({ currentPassword: err.message })
      else if (err.fields) setErrors(err.fields)
      else setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }
  const signOutEverywhere = async () => {
    setBusyAll(true)
    try {
      await logoutAll()
      navigate('/login', { replace: true })
    } catch (err) {
      setMsg({ ok: false, text: err.message })
      setBusyAll(false)
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} noValidate className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-gold-100">Change password</h3>
        <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
        <TextField
          name="currentPassword"
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={onChange}
          error={errors.currentPassword}
          maxLength={72}
        />
        <TextField
          name="newPassword"
          label="New password"
          type="password"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={onChange}
          error={errors.newPassword}
          maxLength={72}
        >
          <PasswordMeter password={values.newPassword} username={user.username} email={user.email} />
        </TextField>
        {msg && (
          <p role="status" className={cn('rounded-xl px-4 py-3 text-sm font-medium text-white', msg.ok ? 'bg-jade/15' : 'bg-ruby/15')}>
            {msg.text}
          </p>
        )}
        <Button type="submit" disabled={busy || !values.newPassword} className="w-full sm:w-auto">
          {busy && <LoaderCircle size={16} className="animate-spin" />} Update password
        </Button>
      </form>

      <div className="rounded-2xl border border-white/15 bg-white/5 p-4">
        <h3 className="flex items-center gap-2 font-semibold text-white">
          <MonitorSmartphone size={18} className="text-teal" /> Signed-in devices
        </h3>
        <p className="mt-1 text-sm text-haze">Lost a phone or used a shared computer? Sign out of every device, including this one.</p>
        <Button variant="glass" size="sm" className="mt-3" onClick={signOutEverywhere} disabled={busyAll}>
          {busyAll && <LoaderCircle size={14} className="animate-spin" />} Sign out everywhere
        </Button>
      </div>
    </div>
  )
}

export default function AccountPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState('wallet')
  const onLogout = async () => {
    await logout()
    navigate('/')
  }

  const missing = [!user.emailVerified && 'confirm your email', !user.phoneVerified && 'add your mobile number'].filter(Boolean)

  return (
    <section className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Accounts made before any of this was asked for keep playing; they
          are only asked, once they are in here, to fill the gaps. */}
      {missing.length > 0 && tab !== 'identity' && (
        <button
          type="button"
          onClick={() => setTab('identity')}
          className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-gold-300/45 bg-gold-300/10 px-4 py-3 text-left text-sm font-medium text-gold-100 hover:bg-gold-300/15"
        >
          <ShieldCheck size={18} className="shrink-0 text-gold-300" />
          <span>
            Finish securing your account: {missing.join(' and ')}. It takes a minute and keeps your coins yours.
          </span>
        </button>
      )}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass gold-frame rounded-3xl p-5 sm:p-7">
        <div className="flex items-center gap-4">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,var(--color-ruby),var(--color-walnut-500))] font-display text-2xl font-bold text-white shadow-glow-deep">
            {user.username.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-semibold text-white">{user.username}</h1>
            <p className="truncate text-sm text-haze">{user.email}</p>
            <p className="mt-0.5 text-xs text-haze">Member since {new Date(user.createdAt).toLocaleDateString([], { dateStyle: 'medium' })}</p>
          </div>
        </div>
        <div className="mt-5 flex items-end justify-between gap-4 rounded-2xl bg-[linear-gradient(120deg,rgb(217_184_115/0.22),rgb(192_74_91/0.18))] p-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-100">Coin balance</p>
            <p className="mt-1 flex items-center gap-2 font-display text-3xl font-bold tabular-nums text-white">
              <Coins size={24} className="text-gold-300" /> {formatCoins(user.balance)}
            </p>
          </div>
          <Button to="/lobby" size="sm">
            Play
          </Button>
        </div>
      </motion.div>

      <div className="mt-6 grid grid-cols-3 rounded-2xl border border-white/15 bg-white/5 p-1" role="tablist">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors',
              tab === id ? 'bg-gold-300 text-ink-950' : 'text-white/80 hover:text-white',
            )}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      <div className="glass mt-4 rounded-3xl p-5 sm:p-7" role="tabpanel">
        {tab === 'wallet' ? <WalletTab /> : tab === 'identity' ? <IdentityTab /> : <SecurityTab />}
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-3.5 text-sm font-semibold text-white hover:bg-white/10"
      >
        <LogOut size={18} /> Sign out
      </button>
      <p className="mt-4 text-center text-xs text-haze">Coins are virtual, for entertainment only, and cannot be bought, sold or cashed out.</p>
    </section>
  )
}
