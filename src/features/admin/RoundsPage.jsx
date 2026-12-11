import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api } from '../../lib/api'
import { Card, Money, Pager, Table, Td } from './ui'
import { when } from './style'
import { cn } from '../../design/ui/cn'

// Every round the floor has played, newest first. One row per round, with
// the config version it ran under, so a result can always be matched back
// to the rules that were in force at the time.

const TABS = [
  { id: '', label: 'All games' },
  { id: 'slot', label: 'Slot' },
  { id: 'roulette', label: 'Roulette' },
  { id: 'blackjack', label: 'Blackjack' },
  { id: 'crash', label: 'Crash' },
]

export default function RoundsPage() {
  const [gameId, setGameId] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    const params = new URLSearchParams({ page: String(page), limit: '25' })
    if (gameId) params.set('gameId', gameId)
    api(`/admin/rounds?${params}`)
      .then((d) => alive && setData(d))
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [gameId, page])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-semibold text-gold-100">Rounds</h1>
          <p className="text-xs text-haze">{data ? `${data.total.toLocaleString()} rounds recorded` : 'Loading…'}</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {TABS.map((t) => (
            <button
              key={t.id || 'all'}
              type="button"
              onClick={() => {
                setGameId(t.id)
                setPage(1)
              }}
              aria-pressed={gameId === t.id}
              className={cn(
                'rounded-lg px-2.5 py-2 text-xs font-bold transition-colors',
                gameId === t.id ? 'bg-gold-400/12 text-gold-100' : 'text-haze hover:text-mist',
              )}
            >
              {t.label}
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
              head={[
                { label: 'When' },
                { label: 'Player' },
                { label: 'Game' },
                { label: 'Stake', right: true },
                { label: 'Paid', right: true },
                { label: 'Net', right: true },
                { label: 'Rules', right: true },
              ]}
              colSpan={7}
              empty={data.rounds.length ? null : 'No rounds here yet.'}
            >
              {data.rounds.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap text-haze">{when(r.at)}</Td>
                  <Td>{r.user?.username ?? <span className="text-haze">deleted</span>}</Td>
                  <Td className="text-haze">{r.gameId}</Td>
                  <Td right><Money n={r.cost} /></Td>
                  <Td right><Money n={r.win} /></Td>
                  <Td right><Money n={r.win - r.cost} signed /></Td>
                  <Td right mono className="text-haze">v{r.configVersion}</Td>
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
