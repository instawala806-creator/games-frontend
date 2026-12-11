import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../auth/useAuth'
import { Money, Pill, Table, Td } from './ui'
import { btn, when } from './style'
import { cn } from '../../design/ui/cn'

// One player, and the three things an operator can do to them: suspend or
// restore the account, grant or remove admin access, and move coins.
//
// A balance change asks for a reason before it will go through. That note
// lands in the ledger row and in the activity trail, so the adjustment can
// still be explained by somebody reading it months later.

const TX = { signup_bonus: 'Signup bonus', bet: 'Bet', win: 'Win', refund: 'Refund', admin_adjust: 'Adjustment' }

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-200">{title}</h3>
      {children}
    </section>
  )
}

export default function PlayerDrawer({ id, onClose, onChanged }) {
  const { user: me } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [done, setDone] = useState(null)

  const load = useCallback(
    () =>
      api(`/admin/users/${id}`)
        .then(setData)
        .catch((err) => setError(err.message)),
    [id],
  )
  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = async (fn, okMessage) => {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await fn()
      await load()
      onChanged?.()
      setDone(okMessage)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const u = data?.user
  const isMe = u?.id === me?.id
  const n = Number(amount)
  const canAdjust = Number.isInteger(n) && n !== 0 && note.trim().length >= 3

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink-950/70 backdrop-blur-sm" />
      <div
        role="dialog"
        aria-label="Player"
        className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-white/10 bg-[linear-gradient(180deg,#102b21,#07110d)] shadow-2xl"
      >
        <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-white/10 bg-ink-950/90 px-5 py-4 backdrop-blur">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold text-gold-100">{u?.username ?? 'Loading…'}</h2>
            <p className="truncate text-xs text-haze">{u?.email}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-haze hover:bg-white/8 hover:text-mist">
            <X size={17} />
          </button>
        </header>

        {!data ? (
          <LoaderCircle className="mx-auto my-20 animate-spin text-haze" />
        ) : (
          <div className="space-y-6 p-5">
            {error && <p className="rounded-lg border border-ruby/40 bg-ruby/10 px-3 py-2 text-sm">{error}</p>}
            {done && <p className="rounded-lg border border-jade/40 bg-jade/10 px-3 py-2 text-sm text-jade">{done}</p>}

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-white/10 bg-ink-950/40 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-haze">Balance</p>
                <p className="font-display text-xl font-bold text-gold-100">
                  <Money n={u.balance} />
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-ink-950/40 p-3">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-haze">Lifetime net</p>
                <p className="font-display text-xl font-bold">
                  <Money n={data.lifetime.net} signed />
                </p>
                <p className="text-[11px] text-haze">
                  {data.lifetime.rounds.toLocaleString()} rounds · staked <Money n={data.lifetime.staked} />
                </p>
              </div>
            </div>

            <Section title="Account">
              <div className="flex flex-wrap items-center gap-2">
                <Pill kind={u.status}>{u.status}</Pill>
                <Pill kind={u.role}>{u.role}</Pill>
                <span className="text-[11px] text-haze">joined {when(u.createdAt)}</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={busy || isMe}
                  onClick={() =>
                    act(
                      () =>
                        api(`/admin/users/${id}`, {
                          method: 'PATCH',
                          body: { status: u.status === 'active' ? 'suspended' : 'active' },
                        }),
                      u.status === 'active' ? 'Account suspended.' : 'Account restored.',
                    )
                  }
                  className={cn(btn.base, u.status === 'active' ? btn.danger : btn.quiet)}
                >
                  {u.status === 'active' ? 'Suspend account' : 'Restore account'}
                </button>
                <button
                  type="button"
                  disabled={busy || isMe}
                  onClick={() =>
                    act(
                      () => api(`/admin/users/${id}`, { method: 'PATCH', body: { role: u.role === 'admin' ? 'user' : 'admin' } }),
                      u.role === 'admin' ? 'Admin access removed.' : 'Admin access granted.',
                    )
                  }
                  className={cn(btn.base, btn.quiet)}
                >
                  {u.role === 'admin' ? 'Remove admin access' : 'Make admin'}
                </button>
              </div>
              {isMe && <p className="text-[11px] text-haze">This is your own account, so these are turned off here.</p>}
              <p className="text-[11px] text-haze">
                Either change signs the player out of every session they currently have.
              </p>
            </Section>

            <Section title="Adjust balance">
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d-]/g, ''))}
                  placeholder="e.g. 500 or -500"
                  aria-label="Amount in coins"
                  className="h-9 w-36 rounded-lg border border-white/12 bg-ink-950/50 px-3 text-sm tabular-nums text-mist outline-none placeholder:text-haze/60 focus:border-gold-300/50"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Reason (required)"
                  aria-label="Reason for the adjustment"
                  maxLength={200}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-white/12 bg-ink-950/50 px-3 text-sm text-mist outline-none placeholder:text-haze/60 focus:border-gold-300/50"
                />
              </div>
              <button
                type="button"
                disabled={busy || !canAdjust}
                onClick={() =>
                  act(
                    () => api(`/admin/users/${id}/adjust`, { method: 'POST', body: { amount: n, note: note.trim() } }),
                    `Balance adjusted by ${n > 0 ? '+' : ''}${n}.`,
                  ).then(() => {
                    setAmount('')
                    setNote('')
                  })
                }
                className={cn(btn.base, btn.primary, 'w-full')}
              >
                {busy ? <LoaderCircle size={15} className="animate-spin" /> : n < 0 ? 'Take coins away' : 'Give coins'}
              </button>
              <p className="text-[11px] text-haze">
                A positive number credits the account, a negative one debits it. The reason is written to the
                ledger and to the activity trail alongside your name.
              </p>
            </Section>

            {data.byGame.length > 0 && (
              <Section title="Play by game">
                <Table wide={false} head={[{ label: 'Game' }, { label: 'Rounds', right: true }, { label: 'Staked', right: true }, { label: 'Net', right: true }]}>
                  {data.byGame.map((g) => (
                    <tr key={g.gameId}>
                      <Td>{g.gameId}</Td>
                      <Td right mono>
                        {g.rounds.toLocaleString()}
                      </Td>
                      <Td right>
                        <Money n={g.staked} />
                      </Td>
                      <Td right>
                        <Money n={g.paid - g.staked} signed />
                      </Td>
                    </tr>
                  ))}
                </Table>
              </Section>
            )}

            <Section title="Recent ledger">
              <Table
                wide={false}
                head={[{ label: 'When' }, { label: 'Type' }, { label: 'Amount', right: true }, { label: 'After', right: true }]}
                empty={data.transactions.length ? null : 'Nothing yet.'}
              >
                {data.transactions.map((t) => (
                  <tr key={t.id}>
                    <Td className="whitespace-nowrap text-haze">{when(t.at)}</Td>
                    <Td>
                      <span className="text-mist">{TX[t.type] ?? t.type}</span>
                      {t.note && <span className="block text-[11px] text-haze">{t.note}</span>}
                    </Td>
                    <Td right>
                      <Money n={t.amount} signed />
                    </Td>
                    <Td right>
                      <Money n={t.balanceAfter} />
                    </Td>
                  </tr>
                ))}
              </Table>
            </Section>
          </div>
        )}
      </div>
    </div>
  )
}
