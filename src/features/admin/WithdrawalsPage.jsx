import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { Card, Table, Td, Pill } from './ui'

const STATUS_KIND = { pending: 'user', completed: 'active', rejected: 'suspended', failed: 'suspended' }

export default function WithdrawalsPage() {
  const [data, setData] = useState(null)
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null)

  const load = () => api('/admin/withdrawals').then(setData).catch(() => {})
  useEffect(() => { load() }, [])

  const resolve = async (id, action) => {
    const note = action === 'reject' ? window.prompt('Rejection reason (optional):') ?? '' : ''
    setBusy(id)
    setMsg(null)
    try {
      await api(`/admin/withdrawals/${id}/resolve`, { method: 'POST', body: { action, adminNote: note } })
      setMsg({ ok: true, text: `Withdrawal ${action}d.` })
      load()
    } catch (err) {
      setMsg({ ok: false, text: err.message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-xl font-semibold text-gold-100">Withdrawals</h1>
      {msg && (
        <p className={`rounded-xl px-4 py-3 text-sm font-medium text-white ${msg.ok ? 'bg-jade/15' : 'bg-ruby/15'}`}>
          {msg.text}
        </p>
      )}
      <Card>
        <Table
          head={[
            { label: 'User' },
            { label: 'Amount' },
            { label: 'Method' },
            { label: 'Details' },
            { label: 'Status' },
            { label: 'Date' },
            { label: 'Actions' },
          ]}
          empty={!data ? 'Loading…' : 'No withdrawals yet.'}
          colSpan={7}
        >
          {data?.withdrawals.map((w) => (
            <tr key={w._id} className="border-b border-white/5">
              <Td>
                <p className="font-semibold text-white">{w.user?.username}</p>
                <p className="text-xs text-haze">{w.user?.email}</p>
              </Td>
              <Td mono>₹{w.amountInr} <span className="text-xs text-haze">({w.coins} coins)</span></Td>
              <Td>{w.upiId ? 'UPI' : 'Bank'}</Td>
              <Td>
                {w.upiId ? (
                  <span className="text-xs">{w.upiId}</span>
                ) : (
                  <span className="text-xs">{w.accountName} · {w.bankAccount} · {w.ifsc}</span>
                )}
              </Td>
              <Td><Pill kind={STATUS_KIND[w.status]}>{w.status}</Pill></Td>
              <Td className="text-xs text-haze">{new Date(w.createdAt).toLocaleString()}</Td>
              <Td>
                {w.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy === w._id}
                      onClick={() => resolve(w._id, 'approve')}
                      className="rounded-lg bg-jade/20 px-3 py-1 text-xs font-semibold text-jade hover:bg-jade/30 disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy === w._id}
                      onClick={() => resolve(w._id, 'reject')}
                      className="rounded-lg bg-ruby/20 px-3 py-1 text-xs font-semibold text-ruby hover:bg-ruby/30 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
                {w.adminNote && <p className="mt-1 text-xs text-haze">{w.adminNote}</p>}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  )
}
