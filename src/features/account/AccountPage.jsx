import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Coins, Fingerprint, Gift, LoaderCircle, LogOut, MonitorSmartphone, ShieldCheck, Wallet, BadgeIndianRupee } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { api, formatCoins } from '../../lib/api'
import Button from '../../design/ui/Button'
import TextField from '../../design/ui/TextField'
import PasswordMeter from '../auth/PasswordMeter'
import IdentityTab from './IdentityTab'
import { cn } from '../../design/ui/cn'

const TABS = [
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'payments', label: 'Payments', icon: BadgeIndianRupee },
  { id: 'identity', label: 'Identity', icon: Fingerprint },
  { id: 'security', label: 'Security', icon: ShieldCheck },
]
const TYPE = {
  signup_bonus: { label: 'Welcome coins', icon: Gift },
  bet: { label: 'Bet', icon: ArrowUpRight },
  win: { label: 'Win', icon: ArrowDownLeft },
  refund: { label: 'Refund', icon: ArrowDownLeft },
  admin_adjust: { label: 'Adjustment', icon: Coins },
  deposit: { label: 'Deposit', icon: ArrowDownLeft },
  withdrawal: { label: 'Withdrawal', icon: ArrowUpRight },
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

const QUICK_AMOUNTS = [100, 200, 300, 500, 1000, 2000]

function AmountGrid({ value, onChange }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {QUICK_AMOUNTS.map((v) => {
        const selected = value === String(v)
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(String(v))}
            className={cn(
              'relative overflow-hidden rounded-2xl border py-3 text-sm font-bold tracking-wide transition-all duration-200',
              selected
                ? 'border-gold-400 bg-[linear-gradient(160deg,var(--color-gold-300),var(--color-gold-500))] text-ink-950 shadow-glow-gold'
                : 'border-white/10 bg-white/5 text-gold-200 hover:border-gold-500/40 hover:bg-white/10',
            )}
          >
            {selected && (
              <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgb(255_255_255/0.15)_50%,transparent_100%)] animate-shimmer" />
            )}
            ₹{v.toLocaleString('en-IN')}
          </button>
        )
      })}
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-haze">
      <span className="h-px flex-1 bg-white/10" />
      {children}
      <span className="h-px flex-1 bg-white/10" />
    </p>
  )
}

function PaymentsTab() {
  const { setBalance } = useAuth()
  const [mode, setMode] = useState('history')
  const [amount, setAmount] = useState('')
  const [upiId, setUpiId] = useState('')
  const [bankAccount, setBankAccount] = useState('')
  const [ifsc, setIfsc] = useState('')
  const [accountName, setAccountName] = useState('')
  const [payMode, setPayMode] = useState('upi')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [history, setHistory] = useState(null)

  useEffect(() => {
    if (mode !== 'history') return
    api('/payments?limit=20').then(setHistory).catch(() => {})
  }, [mode])

  const reset = () => { setAmount(''); setUpiId(''); setBankAccount(''); setIfsc(''); setAccountName(''); setMsg(null) }

  const handleDeposit = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      const { orderId, amount: amt, currency, keyId } = await api('/payments/deposit/order', {
        method: 'POST', body: { amount: Number(amount) },
      })
      const rzp = new window.Razorpay({
        key: keyId, amount: amt, currency, order_id: orderId,
        name: 'Nocturne Gold', description: 'Add coins to your wallet',
        theme: { color: '#D9B873' },
        handler: async ({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) => {
          try {
            const res = await api('/payments/deposit/verify', {
              method: 'POST',
              body: { razorpayOrderId: razorpayOrderId ?? orderId, razorpayPaymentId, razorpaySignature },
            })
            setBalance(res.balance)
            setMsg({ ok: true, text: `₹${amount} deposited! ${res.coins} coins added.` })
            reset(); setMode('history')
          } catch (err) { setMsg({ ok: false, text: err.message }) }
        },
        modal: { ondismiss: () => setBusy(false) },
      })
      rzp.open()
    } catch (err) {
      setMsg({ ok: false, text: err.message }); setBusy(false)
    }
  }

  const handleWithdraw = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      const res = await api('/payments/withdraw', {
        method: 'POST',
        body: {
          amount: Number(amount),
          upiId: payMode === 'upi' ? upiId : undefined,
          bankAccount: payMode === 'bank' ? bankAccount : undefined,
          ifsc: payMode === 'bank' ? ifsc : undefined,
          accountName: payMode === 'bank' ? accountName : undefined,
        },
      })
      setMsg({ ok: true, text: `Withdrawal of ₹${amount} requested. ${res.coins} coins deducted. Processed in 24–48 hrs.` })
      reset(); setMode('history')
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally { setBusy(false) }
  }

  const statusColor = (s) => s === 'completed' ? 'text-jade' : s === 'pending' ? 'text-gold-300' : 'text-ruby'
  const statusDot = (s) => s === 'completed' ? 'bg-jade' : s === 'pending' ? 'bg-gold-300' : 'bg-ruby'

  return (
    <div className="space-y-5">
      {/* Tab switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/10 bg-ink-900/60 p-1">
        {[['history', 'History'], ['deposit', 'Deposit'], ['withdraw', 'Withdraw']].map(([m, label]) => (
          <button key={m} type="button" onClick={() => { setMode(m); setMsg(null) }}
            className={cn(
              'relative rounded-xl py-2.5 text-sm font-bold tracking-wide transition-all duration-200',
              mode === m
                ? 'bg-[linear-gradient(160deg,var(--color-gold-300),var(--color-gold-500))] text-ink-950 shadow-glow-gold'
                : 'text-haze hover:text-gold-200',
            )}>
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className={cn(
          'flex items-start gap-3 rounded-2xl border px-4 py-3',
          msg.ok ? 'border-jade/30 bg-jade/10 text-jade' : 'border-ruby/30 bg-ruby/10 text-ruby',
        )}>
          <span className="mt-0.5 text-base">{msg.ok ? '✓' : '✕'}</span>
          <p className="text-sm font-medium">{msg.text}</p>
        </div>
      )}

      {/* ── DEPOSIT ── */}
      {mode === 'deposit' && (
        <form onSubmit={handleDeposit} className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 space-y-4">
            <SectionLabel>Quick Select</SectionLabel>
            <AmountGrid value={amount} onChange={setAmount} />
            <SectionLabel>Or Enter Amount</SectionLabel>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-gold-300">₹</span>
              <input
                type="number" min="100" max="100000" required
                value={amount} onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className="h-12 w-full rounded-xl border border-white/15 bg-white/8 pl-9 pr-4 text-base font-bold text-white placeholder:text-haze/50 focus:border-gold-300 focus:outline-none transition-colors"
              />
            </div>
          </div>
          <div className="rounded-2xl border border-white/8 bg-white/3 px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-haze">Min ₹100 · Max ₹1,00,000 · 1 INR = 1 Coin</span>
            {amount && <span className="text-sm font-bold text-gold-300">{Number(amount).toLocaleString('en-IN')} coins</span>}
          </div>
          <Button type="submit" disabled={busy || !amount} className="w-full" size="lg">
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <ArrowDownLeft size={18} />}
            {busy ? 'Opening payment…' : 'Pay with Razorpay'}
          </Button>
        </form>
      )}

      {/* ── WITHDRAW ── */}
      {mode === 'withdraw' && (
        <form onSubmit={handleWithdraw} className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 space-y-4">
            <SectionLabel>Quick Select</SectionLabel>
            <AmountGrid value={amount} onChange={setAmount} />
            <SectionLabel>Or Enter Amount</SectionLabel>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-gold-300">₹</span>
              <input
                type="number" min="500" required
                value={amount} onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className="h-12 w-full rounded-xl border border-white/15 bg-white/8 pl-9 pr-4 text-base font-bold text-white placeholder:text-haze/50 focus:border-gold-300 focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-ink-900/40 p-4 space-y-4">
            <SectionLabel>Payout Method</SectionLabel>
            <div className="grid grid-cols-2 gap-2">
              {[['upi', 'UPI'], ['bank', 'Bank Transfer']].map(([m, label]) => (
                <button key={m} type="button" onClick={() => setPayMode(m)}
                  className={cn(
                    'rounded-xl border py-2.5 text-sm font-bold transition-all duration-200',
                    payMode === m
                      ? 'border-gold-400 bg-[linear-gradient(160deg,var(--color-gold-300),var(--color-gold-500))] text-ink-950 shadow-glow-gold'
                      : 'border-white/10 bg-white/5 text-haze hover:border-white/20 hover:text-white',
                  )}>
                  {label}
                </button>
              ))}
            </div>
            {payMode === 'upi' ? (
              <TextField label="UPI ID" value={upiId} onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@upi" required />
            ) : (
              <div className="space-y-3">
                <TextField label="Account Holder Name" value={accountName} onChange={(e) => setAccountName(e.target.value)} required />
                <TextField label="Account Number" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} required />
                <TextField label="IFSC Code" value={ifsc} onChange={(e) => setIfsc(e.target.value)} required />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/8 bg-white/3 px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-haze">Min ₹500 · Processed in 24–48 hrs</span>
            {amount && <span className="text-sm font-bold text-ruby">{Number(amount).toLocaleString('en-IN')} coins</span>}
          </div>
          <Button type="submit" disabled={busy || !amount} className="w-full" size="lg" variant="glass">
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <ArrowUpRight size={18} />}
            {busy ? 'Processing…' : 'Request Withdrawal'}
          </Button>
        </form>
      )}

      {/* ── HISTORY ── */}
      {mode === 'history' && (
        !history ? (
          <p className="flex items-center gap-2 py-10 text-sm text-haze justify-center">
            <LoaderCircle size={16} className="animate-spin" /> Loading…
          </p>
        ) : history.payments.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-haze">
            <BadgeIndianRupee size={32} className="opacity-30" />
            <p className="text-sm">No transactions yet.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {history.payments.map((p) => (
              <li key={p._id} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/4 px-4 py-3 transition-colors hover:bg-white/7">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', statusDot(p.status))} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold capitalize text-white">
                    {p.type}
                    <span className={cn('ml-2 text-xs font-medium', statusColor(p.status))}>{p.status}</span>
                  </p>
                  <p className="text-xs text-haze">{new Date(p.createdAt).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-white">₹{p.amountInr?.toLocaleString('en-IN')}</p>
                  <p className="text-xs text-haze">{formatCoins(p.coins)} coins</p>
                </div>
              </li>
            ))}
          </ul>
        )
      )}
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
        {tab === 'wallet' ? <WalletTab /> : tab === 'payments' ? <PaymentsTab /> : tab === 'identity' ? <IdentityTab /> : <SecurityTab />}
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 py-3.5 text-sm font-semibold text-white hover:bg-white/10"
      >
        <LogOut size={18} /> Sign out
      </button>
      <p className="mt-4 text-center text-xs text-haze">1 INR = 1 Coin. Withdrawals are processed within 24–48 hours.</p>
    </section>
  )
}
