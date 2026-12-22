'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowLeft, Check, Plus, Trophy } from 'lucide-react'
import type { Team } from '@/lib/cricket'
import {
  emptyTournament,
  generateTournamentFixtures,
  tournamentError,
  type Tournament,
  type TournamentFormat,
} from '@/lib/tournament'
import { TournamentBoard } from './tournament-board'
import './tournaments.css'

async function fetcher(url: string) {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw new Error('Unable to load data')
  return r.json()
}
const labels = { league: 'League', knockout: 'Knockout', groups_knockout: 'Groups + knockout' }

export function TournamentManager() {
  const { data, mutate, error } = useSWR<Tournament[]>('/api/tournaments', fetcher, { refreshInterval: 15000 })
  const squads = useSWR<Team[]>('/api/teams', fetcher)
  const [selected, setSelected] = useState<string>()
  const [draft, setDraft] = useState<Tournament>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const active = data?.find((t) => t.id === selected) ?? data?.[0]
  const editing = draft || !active
  const current = draft ?? active
  function choose(id?: string) {
    setSelected(id)
    setMessage('')
    setDraft(undefined)
  }
  function create() {
    setDraft(emptyTournament())
    setMessage('')
  }
  async function save(t: Tournament, remove = false) {
    if (remove && !confirm(`Delete ${t.name}? Saved match scorecards will stay in History.`)) return
    setBusy(true)
    setMessage('')
    try {
      const r = await fetch('/api/tournaments' + (remove ? '?id=' + encodeURIComponent(t.id) : ''), {
        method: remove ? 'DELETE' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: remove ? undefined : JSON.stringify(t),
      })
      if (!r.ok) {
        setMessage((await r.json()).error)
        return
      }
      await mutate()
      choose(remove ? undefined : t.id)
    } catch {
      setMessage('Could not confirm the change. Refresh and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="cup min-h-screen font-sans">
      <header className="surface border-b">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <a href="/" className="flex items-center gap-2 font-bold tracking-wider">
              <ArrowLeft size={17} /> CRICKET CONTROL
            </a>
            <div className="flex flex-wrap items-center gap-2">
              {data?.length ? (
                <select
                  aria-label="Tournament"
                  value={draft ? '' : active?.id}
                  disabled={busy}
                  onChange={(e) => choose(e.target.value)}
                >
                  {draft && (
                    <option value="" disabled>
                      Choose tournament
                    </option>
                  )}
                  {data.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <button className="primary" onClick={create} disabled={busy}>
                <Plus size={16} />
                New tournament
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl p-4 md:p-6">
        <section className="cup-hero mb-5 flex flex-col justify-center overflow-hidden border px-5 py-7 md:px-8">
          <div className="flex items-center gap-2 font-bold uppercase tracking-widest text-bug-gold">
            <Trophy size={17} />
            {editing ? 'Tournament control' : active?.status}
          </div>
          <h1 className="my-2 max-w-[68%] font-condensed text-4xl font-bold uppercase leading-none wrap-anywhere md:text-5xl">
            {current?.name || 'New tournament'}
          </h1>
          <p className="max-w-[68%] text-base">
            {current
              ? `${labels[current.format]} · ${current.teams.length} teams · ${current.overs} overs`
              : 'Choose teams and build your match schedule.'}
          </p>
        </section>
        {message && (
          <p role="alert" className="mb-4 text-bug-gold">
            {message}
          </p>
        )}
        {error || squads.error ? (
          <p role="alert">Unable to load tournaments or teams. Please refresh.</p>
        ) : !data || !squads.data ? (
          <p>Loading tournaments…</p>
        ) : editing ? (
          <Setup
            key={draft?.id ?? 'first'}
            initial={draft}
            teams={squads.data}
            busy={busy}
            save={save}
            cancel={active ? () => choose(active.id) : undefined}
          />
        ) : (
          active && (
            <TournamentBoard
              key={active.id}
              tournament={active}
              teams={squads.data}
              edit={() => setDraft(active)}
              remove={() => save(active, true)}
              busy={busy}
            />
          )
        )}
      </div>
    </main>
  )
}

function Setup({
  initial,
  teams,
  busy,
  save,
  cancel,
}: {
  initial?: Tournament
  teams: Team[]
  busy: boolean
  save: (t: Tournament) => void
  cancel?: () => void
}) {
  const [base] = useState(emptyTournament)
  const [changes, setChanges] = useState<Partial<Tournament>>({})
  const t = { ...(initial ?? base), ...changes }
  const update = (patch: Partial<Tournament>) => setChanges({ ...changes, ...patch })
  const issue = tournamentError(t)
  const fixtures = issue ? [] : generateTournamentFixtures(t).fixtures
  const code = (id: string) => t.teams.find((x) => x.id === id)?.shortName
  return (
    <form
      className="grid items-start gap-5 md:grid-cols-[1.2fr_1fr]"
      onSubmit={(e) => {
        e.preventDefault()
        if (!issue && !busy) save(t)
      }}
    >
      <section className="surface border p-5">
        <h2>Competition setup</h2>
        <div className="grid grid-cols-2 gap-4">
          <label className="col-span-2">
            Tournament name
            <input
              required
              maxLength={90}
              placeholder="e.g. Summer Cup"
              value={t.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label>
            Short name
            <input
              required
              placeholder="SUM"
              maxLength={8}
              value={t.shortName}
              onChange={(e) => update({ shortName: e.target.value.toUpperCase() })}
            />
          </label>
          <label>
            Overs per side
            <input
              type="number"
              required
              min={1}
              max={100}
              value={t.overs || ''}
              onChange={(e) => update({ overs: +e.target.value })}
            />
          </label>
          <label className={t.format === 'knockout' ? 'col-span-2' : ''}>
            Format
            <select value={t.format} onChange={(e) => update({ format: e.target.value as TournamentFormat })}>
              {Object.entries(labels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {t.format === 'league' && (
            <label>
              Games per pair
              <select value={t.legs ?? 1} onChange={(e) => update({ legs: +e.target.value })}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          {t.format === 'groups_knockout' && (
            <label>
              Groups
              <select value={t.groupsCount} onChange={(e) => update({ groupsCount: +e.target.value })}>
                {[2, 4].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="mt-6 mb-3 flex items-center justify-between">
          <b>Teams · {t.teams.length} selected</b>
          <a className="text-bug-gold" href="/teams">
            Manage teams
          </a>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {teams.map((team) => {
            const index = t.teams.findIndex((x) => x.id === team.id)
            const duplicate =
              index < 0 && t.teams.some((x) => x.shortName.toUpperCase() === team.shortName.toUpperCase())
            return (
              <button
                type="button"
                key={team.id}
                aria-pressed={index >= 0}
                disabled={duplicate}
                className="team"
                onClick={() =>
                  update({
                    teams:
                      index >= 0
                        ? t.teams.filter((x) => x.id !== team.id)
                        : [...t.teams, { id: team.id, shortName: team.shortName, name: team.name }],
                  })
                }
              >
                {index >= 0 && <Check size={16} />}
                <span>
                  {team.name}
                  <small className="block font-normal">
                    {team.shortName} · {duplicate ? 'Code in use' : `${team.players.length} players`}
                  </small>
                </span>
              </button>
            )
          })}
        </div>
        <div className="mt-5 flex gap-2">
          <button className="primary flex-1" disabled={busy || !!issue || !t.name.trim() || !t.shortName.trim()}>
            {busy ? 'Saving…' : 'Save schedule'}
          </button>
          {cancel && (
            <button type="button" disabled={busy} onClick={cancel}>
              Cancel
            </button>
          )}
        </div>
      </section>
      <section className="surface border p-5">
        <h2>Schedule preview</h2>
        <p className="muted">
          {t.format === 'league'
            ? 'Play every other team. The highest ranked side wins.'
            : t.format === 'knockout'
              ? 'Single elimination. Winners advance to the next round.'
              : 'Top two per group advance to knockout rounds.'}
        </p>
        {issue ? (
          <p className="mt-4 border-t pt-4 text-bug-gold">{issue}</p>
        ) : (
          <>
            <p className="my-3 font-bold text-bug-gold">{fixtures.length} opening fixtures</p>
            <div className="max-h-80 overflow-auto">
              {fixtures.map((f) => (
                <div key={f.id} className="flex justify-between border-t py-3">
                  <span className="muted uppercase">
                    {f.group ? 'Group ' + f.group : f.stage} · R{f.round}
                  </span>
                  <b>
                    {code(f.homeId)} v {code(f.awayId)}
                  </b>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </form>
  )
}
