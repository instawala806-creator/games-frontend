import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api } from '../../lib/api'
import { Card, Pager, Table, Td } from './ui'
import { when } from './style'
import { cn } from '../../design/ui/cn'

// The trail: who signed in, who was refused, and every change an operator
// has made. Entries are written as things happen and are never edited from
// here, so the list is a record rather than a view that can be tidied up.

const LABEL = {
  'auth.register': 'Registered',
  'auth.login': 'Signed in',
  'auth.login_passkey': 'Signed in with a passkey',
  'auth.login_step_up': 'Confirmed a new browser',
  'auth.login_failed': 'Sign-in failed',
  'auth.logout': 'Signed out',
  'auth.logout_all': 'Signed out everywhere',
  'auth.password_changed': 'Changed password',
  'auth.email_verified': 'Confirmed an email',
  'auth.phone_verified': 'Confirmed a number',
  'auth.passkey_added': 'Added a passkey',
  'auth.passkey_removed': 'Removed a passkey',
  'auth.device_removed': 'Forgot a browser',
  'admin.user_updated': 'Changed an account',
  'admin.balance_adjusted': 'Adjusted a balance',
  'admin.game_updated': 'Changed a game',
  'admin.withdrawal_resolved': 'Settled a withdrawal',
}

const FILTERS = [
  { id: '', label: 'Everything' },
  { id: 'admin.balance_adjusted', label: 'Adjustments' },
  { id: 'admin.user_updated', label: 'Account changes' },
  { id: 'admin.game_updated', label: 'Game changes' },
  { id: 'auth.login_failed', label: 'Failed sign-ins' },
]

/** The interesting part of an entry, in words rather than as raw JSON. */
function detail(e) {
  const m = e.meta ?? {}
  if (e.action === 'admin.balance_adjusted') {
    return `${m.amount > 0 ? '+' : ''}${m.amount} to ${m.username ?? e.target} — ${m.note}`
  }
  if (e.action === 'admin.user_updated') {
    return [m.status && `status → ${m.status}`, m.role && `role → ${m.role}`].filter(Boolean).join(', ')
  }
  if (e.action === 'admin.game_updated') {
    return [e.target, m.enabled !== undefined && `enabled → ${m.enabled}`, m.status && `status → ${m.status}`, m.version && `v${m.version}`]
      .filter(Boolean)
      .join(' · ')
  }
  return e.target ?? ''
}

export default function ActivityPage() {
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    const params = new URLSearchParams({ page: String(page), limit: '30' })
    if (action) params.set('action', action)
    api(`/admin/activity?${params}`)
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [action, page])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-semibold text-gold-100">Activity</h1>
          <p className="text-xs text-haze">Written as it happens, and never edited from here.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.id || 'all'}
              type="button"
              onClick={() => {
                setAction(f.id)
                setPage(1)
              }}
              aria-pressed={action === f.id}
              className={cn(
                'rounded-lg px-2.5 py-2 text-xs font-bold transition-colors',
                action === f.id ? 'bg-gold-400/12 text-gold-100' : 'text-haze hover:text-mist',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl border border-ruby/40 bg-ruby/10 p-4 text-sm">{error}</p>}

      <Card>
        {!data ? (
          <LoaderCircle className="mx-auto my-16 animate-spin text-haze" />
        ) : (
          <>
            <Table
              head={[{ label: 'When' }, { label: 'Who' }, { label: 'What' }, { label: 'Detail' }, { label: 'From', right: true }]}
              colSpan={5}
              empty={data.events.length ? null : 'Nothing recorded here yet.'}
            >
              {data.events.map((e) => (
                <tr key={e.id}>
                  <Td className="whitespace-nowrap text-haze">{when(e.at)}</Td>
                  <Td>{e.actor?.username ?? <span className="text-haze">—</span>}</Td>
                  <Td className="whitespace-nowrap">{LABEL[e.action] ?? e.action}</Td>
                  <Td className="text-haze">{detail(e)}</Td>
                  <Td right mono className="text-haze">{e.ip ?? '—'}</Td>
                </tr>
              ))}
            </Table>
            <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  )
}
