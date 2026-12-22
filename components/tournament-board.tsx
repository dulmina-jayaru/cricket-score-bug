'use client'

import { useState } from 'react'
import useSWR from 'swr'
import {
  champions,
  leaderboard,
  type Tournament,
  type TournamentFixture,
  type PlayerTotal,
} from '@/lib/tournament'
import type { MatchState, Team } from '@/lib/cricket'
import { MatchDialog } from './match-dialog'

export function TournamentBoard({
  tournament: t,
  teams,
  edit,
  remove,
  busy,
}: {
  tournament: Tournament
  teams: Team[]
  edit: () => void
  remove: () => void
  busy: boolean
}) {
  const [fixture, setFixture] = useState<TournamentFixture>()
  const { data: match, error } = useSWR<MatchState>('/api/match', async (url) => {
    const r = await fetch(url)
    if (!r.ok) throw Error()
    return r.json()
  })
  const [tab, setTab] = useState('Fixtures')
  const name = (id: string) => t.teams.find((x) => x.id === id)?.shortName ?? ''
  const players = leaderboard(t)
  const winners = champions(t)
  const complete = t.status === 'complete'
  const live = match?.fixture && !match.matchOver
  const played = t.fixtures.filter((x) => x.status === 'complete').length
  const award = (k: 'runs' | 'wickets' | 'points') => {
    const high = Math.max(0, ...players.map((x) => x[k]))
    return high
      ? players
          .filter((x) => x[k] === high)
          .map((x) => `${x.name} (${x.team})`)
          .join(' & ') + ` · ${high}`
      : '—'
  }
  return (
    <>
      <div className="mb-5 grid gap-3 md:grid-cols-2">
        <section className="surface border p-4">
          <p className="muted">{complete ? 'Champions' : 'Match progress'}</p>
          <strong className="font-condensed text-2xl text-bug-gold">
            {complete
              ? winners.map((x) => x.name).join(' & ')
              : `${played} of ${t.fixtures.length} scheduled matches complete`}
          </strong>
        </section>
        <section className="surface border p-4">
          <p className="muted">{complete ? 'Player of the tournament' : 'Performance leader'} · points</p>
          <strong className="font-condensed text-2xl text-bug-gold">{award('points')}</strong>
        </section>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {['Fixtures', 'Standings', 'Players'].map((x) => (
          <button key={x} aria-pressed={tab === x} onClick={() => setTab(x)}>
            {x}
          </button>
        ))}
      </div>
      <section className="surface border p-4">
        {tab === 'Fixtures' ? (
          <>
            {error && <p role="alert">Could not load the active match.</p>}
            {live && (
              <a href="/" className="mb-4 block text-bug-gold">
                Resume live match · {match.home} v {match.away}
              </a>
            )}
            {t.format !== 'league' && !complete && (
              <p className="muted mb-3">
                Next round appears after all results. Tied or unfinished knockout games get a replay.
              </p>
            )}
            {t.fixtures.map((f, i) => (
              <div key={f.id} className="flex flex-wrap items-center justify-between border-t py-3">
                <div>
                  <span className="muted uppercase">
                    #{i + 1} · {f.group ? 'Group ' + f.group : f.stage} · R{f.round}
                    {f.replay ? ' · Replay' : ''}
                  </span>
                  <div className="font-condensed text-xl font-semibold">
                    {[f.homeId, f.awayId].map((id, j) => (
                      <span key={id}>
                        {j ? '  v  ' : ''}
                        {name(id)} {f.scores?.find((s) => s.code === name(id))?.score}
                      </span>
                    ))}
                  </div>
                </div>
                {f.status === 'complete' ? (
                  <b className="text-bug-gold">{f.result}</b>
                ) : f.status === 'live' ? (
                  <a className="primary" href="/">
                    Resume
                  </a>
                ) : (
                  <button disabled={!match || live || busy} className="primary" onClick={() => setFixture(f)}>
                    Start match
                  </button>
                )}
              </div>
            ))}
          </>
        ) : tab === 'Standings' ? (
          <>
            {t.format !== 'knockout' && (
              <p className="muted mb-4">
                Win 2 · Tie or no result 1 · Loss 0. Ranked by points, wins, then net run rate.{' '}
                {t.format === 'league'
                  ? 'Exact ties share the title.'
                  : 'Group ties then follow selection order. Top two advance.'}
              </p>
            )}
            {Array.from(new Set(t.teams.map((team) => team.group))).map((g) => (
              <div key={g ?? 'all'} className="mb-3 overflow-auto">
                <h2>{g ? 'Group ' + g : t.format === 'league' ? 'Points table' : 'Knockout record'}</h2>
                <table>
                  <thead>
                    <tr>
                      {['Team', 'P', 'W', 'L', 'T/NR', 'NRR', 'Pts'].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.standings
                      .filter((r) => r.group === g)
                      .map((r, i) => (
                        <tr key={r.teamId}>
                          <td>
                            {i + 1}. {name(r.teamId)}
                          </td>
                          <td>{r.played}</td>
                          <td>{r.won}</td>
                          <td>{r.lost}</td>
                          <td>{r.tied}</td>
                          <td>{r.netRunRate.toFixed(3)}</td>
                          <td>{r.points}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ))}
          </>
        ) : (
          <>
            <h2>Player rankings</h2>
            <p>Most runs: {award('runs')}</p>
            <p>Most wickets: {award('wickets')}</p>
            <p className="muted my-3">
              1 point per run · 20 per credited wicket. Includes both innings of ended matches. Equal scores share
              awards.
            </p>
            {players.length ? (
              <PlayerTable players={players} />
            ) : (
              <p>End a scored match to see player statistics.</p>
            )}
          </>
        )}
      </section>
      <div className="mt-4 flex gap-2">
        {!played && !t.fixtures.some((f) => f.matchId) && <button onClick={edit}>Edit schedule</button>}
        <button disabled={busy || t.fixtures.some((x) => x.status === 'live')} onClick={remove}>
          Delete tournament
        </button>
      </div>
      {fixture && match && (
        <MatchDialog
          action="new"
          state={match}
          teams={teams}
          pending={false}
          onClose={() => setFixture(undefined)}
          onConfirm={() => setFixture(undefined)}
          onStart={() => window.location.assign('/')}
          fixture={{
            tournamentId: t.id,
            fixtureId: fixture.id,
            home: name(fixture.homeId),
            away: name(fixture.awayId),
            overs: t.overs,
          }}
        />
      )}
    </>
  )
}

function PlayerTable({ players }: { players: PlayerTotal[] }) {
  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            {['Player', 'Team', 'Matches', 'Runs', 'SR', 'Wickets', 'Econ', 'Points'].map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((p) => (
            <tr key={p.team + ':' + p.name}>
              <td>{p.name}</td>
              <td>{p.team}</td>
              <td>{p.matches}</td>
              <td>{p.runs}</td>
              <td>{p.balls ? ((p.runs * 100) / p.balls).toFixed(1) : '—'}</td>
              <td>{p.wickets}</td>
              <td>{p.bowled ? ((p.conceded * 6) / p.bowled).toFixed(2) : '—'}</td>
              <td>{p.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
