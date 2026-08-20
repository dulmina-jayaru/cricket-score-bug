'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { ArrowLeft, CalendarDays, Plus, Save, Swords, Trash2, Trophy } from 'lucide-react'
import type { Team } from '@/lib/cricket'
import { emptyTournament, generateTournamentFixtures, type Tournament, type TournamentFormat } from '@/lib/tournament'

const fetcher = (url: string) => fetch(url, { cache: 'no-store' }).then((response) => response.json())
const formatLabel: Record<TournamentFormat, string> = { league: 'League', knockout: 'Knockout', groups_knockout: 'Groups + Knockout' }

export function TournamentManager() {
  const { data: tournaments = [], mutate } = useSWR<Tournament[]>('/api/tournaments', fetcher)
  const { data: teams = [] } = useSWR<Team[]>('/api/teams', fetcher)
  const [draft, setDraft] = useState<Tournament>(emptyTournament)
  const [selectedId, setSelectedId] = useState<string>()
  const selected = tournaments.find((item) => item.id === selectedId)
  const active = selected ?? draft
  const teamMap = useMemo(() => new Map(active.teams.map((team) => [team.id, team])), [active.teams])
  const update = (patch: Partial<Tournament>) => selected ? setDraft({ ...selected, ...patch }) : setDraft((value) => ({ ...value, ...patch }))
  const working = selected ? (draft.id === selected.id ? draft : selected) : draft

  function editTournament(tournament: Tournament) { setSelectedId(tournament.id); setDraft(tournament) }
  function newTournament() { setSelectedId(undefined); setDraft(emptyTournament()) }
  function toggleTeam(team: Team) {
    const exists = working.teams.some((item) => item.id === team.id)
    update({ teams: exists ? working.teams.filter((item) => item.id !== team.id) : [...working.teams, { id: team.id, name: team.name, shortName: team.shortName }] })
  }
  async function save() {
    const generated = generateTournamentFixtures(working)
    const body = { ...working, ...generated }
    await fetch('/api/tournaments', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    setDraft(body)
    setSelectedId(body.id)
    mutate()
  }
  async function remove(id: string) { await fetch(`/api/tournaments?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); newTournament(); mutate() }

  return <main className="min-h-screen bg-[#0b1018] font-sans text-[#e9edf2]">
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#29313c] bg-[#111923] px-5 py-3">
      <div className="flex items-center gap-3"><a href="/" aria-label="Back to control" className="border border-[#394556] p-2"><ArrowLeft size={17}/></a><div className="flex h-9 w-9 items-center justify-center bg-[#e9a928] text-[#111923]"><Trophy size={19}/></div><div><h1 className="font-condensed text-lg font-black tracking-[.14em]">TOURNAMENT CONTROL</h1><p className="text-[10px] tracking-widest text-[#8995a5]">LEAGUE · KNOCKOUT · GROUP STAGES</p></div></div>
      <button onClick={newTournament} className="flex items-center gap-2 bg-[#263142] px-4 py-2 text-xs font-bold"><Plus size={15}/> NEW TOURNAMENT</button>
    </header>
    <div className="grid min-h-[calc(100vh-64px)] lg:grid-cols-[300px_minmax(0,1fr)]">
      <aside className="border-r border-[#29313c] bg-[#0e151f] p-4">
        <p className="mb-3 text-[10px] font-bold tracking-[.2em] text-[#8995a5]">TOURNAMENTS</p>
        <div className="flex flex-col gap-2">{tournaments.map((item) => <button key={item.id} onClick={() => editTournament(item)} className={`border p-3 text-left ${selectedId === item.id ? 'border-[#e9a928] bg-[#241d0e]' : 'border-[#29313c] bg-[#111923]'}`}><div className="flex justify-between gap-2"><b>{item.name}</b><span className="text-[9px] text-[#e9a928]">{item.status.toUpperCase()}</span></div><p className="mt-1 text-[10px] text-[#8995a5]">{formatLabel[item.format]} · {item.teams.length} teams</p></button>)}</div>
      </aside>
      <section className="min-w-0 p-5">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="border border-[#29313c] bg-[#111923] p-4">
            <p className="mb-4 text-[10px] font-bold tracking-[.2em] text-[#e9a928]">TOURNAMENT SETUP</p>
            <div className="grid gap-3"><Field label="NAME"><input value={working.name} onChange={(event) => update({ name: event.target.value })} className="control-input"/></Field><div className="grid grid-cols-2 gap-3"><Field label="SHORT NAME"><input value={working.shortName} maxLength={8} onChange={(event) => update({ shortName: event.target.value.toUpperCase() })} className="control-input"/></Field><Field label="OVERS"><input type="number" min={1} value={working.overs} onChange={(event) => update({ overs: Number(event.target.value) })} className="control-input"/></Field></div><Field label="FORMAT"><select value={working.format} onChange={(event) => update({ format: event.target.value as TournamentFormat })} className="control-input">{Object.entries(formatLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>{working.format === 'groups_knockout' ? <Field label="GROUPS"><input type="number" min={2} max={8} value={working.groupsCount} onChange={(event) => update({ groupsCount: Number(event.target.value) })} className="control-input"/></Field> : null}<Field label="STATUS"><select value={working.status} onChange={(event) => update({ status: event.target.value as Tournament['status'] })} className="control-input"><option value="draft">Draft</option><option value="active">Active</option><option value="complete">Complete</option></select></Field></div>
            <p className="mb-2 mt-5 text-[10px] font-bold tracking-[.2em] text-[#8995a5]">PARTICIPATING TEAMS</p><div className="grid grid-cols-2 gap-2">{teams.map((team) => { const activeTeam = working.teams.some((item) => item.id === team.id); return <button key={team.id} onClick={() => toggleTeam(team)} className={`border px-3 py-2 text-left text-xs font-bold ${activeTeam ? 'border-[#65c18c] bg-[#13241c] text-[#65c18c]' : 'border-[#394556] text-[#8995a5]'}`}>{team.shortName} <span className="font-normal">{team.name}</span></button> })}</div>
            <div className="mt-5 flex gap-2"><button disabled={!working.name || !working.shortName || working.teams.length < 2} onClick={save} className="flex flex-1 items-center justify-center gap-2 bg-[#e9a928] px-4 py-3 text-xs font-black text-[#111923] disabled:opacity-40"><Save size={15}/> SAVE & GENERATE</button>{selectedId ? <button onClick={() => remove(selectedId)} aria-label="Delete tournament" className="border border-[#c64545] px-4 text-[#ff7382]"><Trash2 size={16}/></button> : null}</div>
          </div>
          <div className="min-w-0 border border-[#29313c] bg-[#111923]">
            <div className="flex items-center justify-between border-b border-[#29313c] px-4 py-3"><div><b className="font-condensed tracking-[.12em]">{working.name || 'TOURNAMENT PREVIEW'}</b><p className="text-[9px] text-[#8995a5]">{formatLabel[working.format]} · {working.overs} overs</p></div><CalendarDays className="text-[#e9a928]" size={18}/></div>
            <div className="grid gap-4 p-4 lg:grid-cols-2"><section><p className="mb-2 text-[9px] font-bold tracking-widest text-[#8995a5]">FIXTURES</p><div className="flex max-h-[480px] flex-col gap-2 overflow-y-auto">{working.fixtures.map((fixture) => <div key={fixture.id} className="border border-[#29313c] bg-[#182231] p-3"><div className="mb-2 flex justify-between text-[9px] text-[#8995a5]"><span>{fixture.group ? `GROUP ${fixture.group}` : fixture.stage.toUpperCase()}</span><span>ROUND {fixture.round}</span></div><div className="flex items-center justify-between gap-2"><b>{teamMap.get(fixture.homeId)?.shortName ?? 'TBD'}</b><Swords size={13} className="text-[#e9a928]"/><b>{teamMap.get(fixture.awayId)?.shortName ?? 'TBD'}</b></div></div>)}{working.fixtures.length === 0 ? <p className="border border-dashed border-[#394556] p-6 text-center text-xs text-[#8995a5]">Save the tournament to generate fixtures.</p> : null}</div></section><section><p className="mb-2 text-[9px] font-bold tracking-widest text-[#8995a5]">STANDINGS</p><div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-[#8995a5]"><th className="pb-2 text-left font-normal">TEAM</th><th>P</th><th>W</th><th>L</th><th>PTS</th></tr></thead><tbody>{working.standings.map((standing) => <tr key={standing.teamId} className="border-t border-[#29313c]"><td className="py-2 font-bold">{teamMap.get(standing.teamId)?.shortName}{standing.group ? <span className="ml-2 text-[9px] text-[#e9a928]">G{standing.group}</span> : null}</td><td className="text-center">{standing.played}</td><td className="text-center">{standing.won}</td><td className="text-center">{standing.lost}</td><td className="text-center font-bold text-[#e9a928]">{standing.points}</td></tr>)}</tbody></table></div></section></div>
          </div>
        </div>
      </section>
    </div>
  </main>
}
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="flex flex-col gap-1.5 text-[9px] font-bold tracking-[.18em] text-[#8995a5]">{label}{children}</label> }
