import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { api } from '../../lib/api'
import { Card, Money, Stat, Table, Td } from './ui'

// What the floor did, in the numbers an operator acts on.
//
// "Margin" is stakes minus payouts: what the house kept. Over a day it is
// mostly noise — the figure worth watching is whether the return to player
// settles near each game's configured rate as the rounds pile up.

const GAMES = { slot: 'Golden Hour', roulette: 'Velvet Wheel', blackjack: 'Twenty-One Noir', crash: 'Brass Ascent' }
const pct = (n) => (n == null ? '—' : `${(n * 100).toFixed(1)}%`)

export default function OverviewPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let alive = true
    const load = () =>
      api('/admin/overview')
        .then((d) => alive && setData(d))
        .catch((err) => alive && setError(err.message))
    load()
    const id = setInterval(load, 20_000) // the floor moves; so should this
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  if (error) return <p className="rounded-xl border border-ruby/40 bg-ruby/10 p-4 text-sm">{error}</p>
  if (!data) return <LoaderCircle className="mx-auto mt-16 animate-spin text-haze" />

  const { players, coinsInPlay, windows, byGame } = data
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-lg font-semibold text-gold-100">Overview</h1>
        <p className="text-xs text-haze">Figures refresh every twenty seconds.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Players" value={<Money n={players.total} />} sub={`${players.active} active · ${players.suspended} suspended`} />
        <Stat label="New today" value={<Money n={players.newToday} />} sub={`${players.newWeek} in the last 7 days`} />
        <Stat label="Coins held by players" value={<Money n={coinsInPlay} />} sub="Across every balance" />
        <Stat
          label="Margin today"
          value={<Money n={windows.today.margin} signed />}
          tone={windows.today.margin >= 0 ? 'good' : 'bad'}
          sub={`${windows.today.rounds.toLocaleString()} rounds · ${windows.today.players} players`}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {[
          ['Today', windows.today],
          ['Last 7 days', windows.week],
          ['All time', windows.allTime],
        ].map(([label, w]) => (
          <Card key={label} title={label}>
            <dl className="grid grid-cols-2 gap-y-2.5 p-4 text-sm">
              <dt className="text-haze">Rounds</dt>
              <dd className="text-right tabular-nums text-mist">{w.rounds.toLocaleString()}</dd>
              <dt className="text-haze">Staked</dt>
              <dd className="text-right text-mist">
                <Money n={w.staked} />
              </dd>
              <dt className="text-haze">Paid out</dt>
              <dd className="text-right text-mist">
                <Money n={w.paid} />
              </dd>
              <dt className="border-t border-white/8 pt-2 font-semibold text-gold-200">Margin</dt>
              <dd className="border-t border-white/8 pt-2 text-right font-semibold">
                <Money n={w.margin} signed />
              </dd>
              <dt className="text-haze">Return to player</dt>
              <dd className="text-right tabular-nums text-mist">{pct(w.staked > 0 ? w.paid / w.staked : null)}</dd>
            </dl>
          </Card>
        ))}
      </div>

      <Card title="By game · last 7 days">
        <Table
          head={[
            { label: 'Game' },
            { label: 'Rounds', right: true },
            { label: 'Players', right: true },
            { label: 'Staked', right: true },
            { label: 'Paid', right: true },
            { label: 'Margin', right: true },
            { label: 'RTP', right: true },
          ]}
          colSpan={7}
          empty={byGame.length ? null : 'No rounds have been played in the last seven days.'}
        >
          {byGame.map((g) => (
            <tr key={g.gameId}>
              <Td>
                <span className="font-semibold text-mist">{GAMES[g.gameId] ?? g.gameId}</span>
              </Td>
              <Td right mono>
                {g.rounds.toLocaleString()}
              </Td>
              <Td right mono>
                {g.players}
              </Td>
              <Td right>
                <Money n={g.staked} />
              </Td>
              <Td right>
                <Money n={g.paid} />
              </Td>
              <Td right>
                <Money n={g.margin} signed />
              </Td>
              <Td right mono>
                {pct(g.rtp)}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  )
}
