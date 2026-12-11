import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, Search } from 'lucide-react'
import { api } from '../../lib/api'
import { useAuth } from '../auth/useAuth'
import { Card, Money, Pager, Pill, Table, Td } from './ui'
import { btn, when } from './style'
import { cn } from '../../design/ui/cn'
import PlayerDrawer from './PlayerDrawer'

// The list of players, and the way into one of them.
//
// Searching is a plain substring over username and email; the server treats
// what is typed as text, never as a pattern, so a stray "*" finds nothing
// rather than everything.

const FILTERS = [
  { id: '', label: 'Everyone' },
  { id: 'active', label: 'Active' },
  { id: 'suspended', label: 'Suspended' },
]

export default function PlayersPage() {
  const { user: me } = useAuth()
  const [query, setQuery] = useState('')
  const [typed, setTyped] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(null) // the player whose drawer is open
  const [reload, setReload] = useState(0)

  // Typing settles before the server is asked, so a search is one request.
  useEffect(() => {
    const id = setTimeout(() => {
      setQuery(typed.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(id)
  }, [typed])

  useEffect(() => {
    let alive = true
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (query) params.set('query', query)
    if (status) params.set('status', status)
    api(`/admin/users?${params}`)
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [query, status, page, reload])

  const refresh = useCallback(() => setReload((r) => r + 1), [])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-semibold text-gold-100">Players</h1>
          <p className="text-xs text-haze">{data ? `${data.total.toLocaleString()} accounts` : 'Loading…'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id || 'all'}
                type="button"
                onClick={() => {
                  setStatus(f.id)
                  setPage(1)
                }}
                aria-pressed={status === f.id}
                className={cn(
                  'rounded-lg px-2.5 py-2 text-xs font-bold transition-colors',
                  status === f.id ? 'bg-gold-400/12 text-gold-100' : 'text-haze hover:text-mist',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Search players</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-haze" />
            <input
              type="search"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Name or email"
              className="h-9 w-52 rounded-lg border border-white/12 bg-ink-950/50 pl-8 pr-3 text-sm text-mist outline-none placeholder:text-haze/70 focus:border-gold-300/50"
            />
          </label>
        </div>
      </div>

      {error && <p className="rounded-xl border border-ruby/40 bg-ruby/10 p-4 text-sm">{error}</p>}

      <Card>
        {!data ? (
          <LoaderCircle className="mx-auto my-16 animate-spin text-haze" />
        ) : (
          <>
            <Table
              head={[
                { label: 'Player' },
                { label: 'Role' },
                { label: 'Status' },
                { label: 'Balance', right: true },
                { label: 'Joined', right: true },
                { label: 'Last seen', right: true },
                { label: '', right: true },
              ]}
              colSpan={7}
              empty={data.users.length ? null : 'No players match that.'}
            >
              {data.users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-white/4">
                  <Td>
                    <span className="block font-semibold text-mist">
                      {u.username}
                      {u.id === me?.id && <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-gold-300">You</span>}
                    </span>
                    <span className="block text-[11px] text-haze">{u.email}</span>
                  </Td>
                  <Td>
                    <Pill kind={u.role}>{u.role}</Pill>
                  </Td>
                  <Td>
                    <Pill kind={u.status}>{u.status}</Pill>
                  </Td>
                  <Td right>
                    <Money n={u.balance} />
                  </Td>
                  <Td right mono className="text-haze">
                    {when(u.createdAt)}
                  </Td>
                  <Td right mono className="text-haze">
                    {when(u.lastLoginAt)}
                  </Td>
                  <Td right>
                    <button type="button" onClick={() => setOpen(u.id)} className={cn(btn.base, btn.quiet)}>
                      Open
                    </button>
                  </Td>
                </tr>
              ))}
            </Table>
            <Pager page={data.page} limit={data.limit} total={data.total} onPage={setPage} />
          </>
        )}
      </Card>

      {open && <PlayerDrawer id={open} onClose={() => setOpen(null)} onChanged={refresh} />}
    </div>
  )
}
