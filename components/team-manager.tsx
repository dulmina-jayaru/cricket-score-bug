'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { ArrowLeft, GripVertical, IdCard, ImageUp, Plus, Radio, Save, Shield, Trash2, UserPlus, X } from 'lucide-react'
import { BATTING_STYLES, BOWLING_STYLES, ROLES, emptyStats, emptyTeam, newPlayer, type CareerStats, type Player, type PlayerRole, type Team } from '@/lib/cricket'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

export function TeamManager() {
  const { data: teams = [], isLoading, mutate } = useSWR<Team[]>('/api/teams', fetcher)
  const [editing, setEditing] = useState<Team | null>(null)
  const [saving, setSaving] = useState(false)

  async function saveTeam(team: Team) {
    setSaving(true)
    await fetch('/api/teams', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(team) })
    await mutate()
    setSaving(false)
    setEditing(null)
  }
  async function deleteTeam(id: string) {
    await fetch('/api/teams', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })
    mutate()
  }

  return (
    <main className="min-h-screen bg-[#0b1018] text-[#e9edf2]">
      <header className="flex h-14 items-center justify-between border-b border-[#29313c] bg-[#111923] px-4">
        <div className="flex items-center gap-3">
          <a href="/" aria-label="Back to console" className="border border-[#29313c] p-2 text-[#aeb8c5]"><ArrowLeft size={16} /></a>
          <div className="flex h-8 w-8 items-center justify-center bg-[#e9a928] text-[#111923]"><Radio size={18} /></div>
          <div><b className="tracking-[.14em]">TEAM MANAGER</b><p className="text-[10px] text-[#8995a5]">SQUADS · PLAYERS · BATTING ORDER</p></div>
        </div>
        <button onClick={() => setEditing(emptyTeam())} className="flex items-center gap-2 bg-[#e9a928] px-3 py-2 font-bold text-[#111923]"><Plus size={15} /> NEW TEAM</button>
      </header>

      <div className="mx-auto max-w-5xl p-4">
        {isLoading ? (
          <p className="py-16 text-center text-sm text-[#8995a5]">Loading squads…</p>
        ) : teams.length === 0 ? (
          <div className="border border-dashed border-[#29313c] bg-[#111923] py-16 text-center">
            <Shield size={28} className="mx-auto text-[#4d5d71]" />
            <p className="mt-3 text-sm text-[#8995a5]">No teams yet. Create your first squad to load it into the match console.</p>
            <button onClick={() => setEditing(emptyTeam())} className="mt-4 bg-[#e9a928] px-4 py-2 font-bold text-[#111923]">CREATE TEAM</button>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {teams.map((t) => (
              <article key={t.id} className="border border-[#29313c] bg-[#111923]">
                <div className="flex items-center justify-between border-b border-[#29313c] px-4 py-3">
                  <div className="flex items-center gap-3">
                    {t.logoUrl ? (
                      <img src={t.logoUrl} alt={`${t.name} logo`} className="h-8 w-8 object-contain" />
                    ) : (
                      <span className="h-8 w-8" style={{ backgroundColor: t.color }} aria-hidden="true" />
                    )}
                    <div><b>{t.name}</b><p className="text-[10px] tracking-widest text-[#8995a5]">{t.shortName}</p></div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => setEditing(t)} className="border border-[#394556] px-3 py-1.5 text-xs font-bold">EDIT</button>
                    <button onClick={() => deleteTeam(t.id)} aria-label={`Delete ${t.name}`} className="border border-[#583036] px-2 py-1.5 text-[#ff7382]"><Trash2 size={14} /></button>
                  </div>
                </div>
                <ul className="divide-y divide-[#1c2530]">
                  {t.players.length === 0 ? (
                    <li className="px-4 py-3 text-xs text-[#8995a5]">No players added.</li>
                  ) : (
                    t.players.map((p, i) => (
                      <li key={p.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                        <span className="w-5 text-[10px] text-[#8995a5]">{i + 1}</span>
                        <span className="flex-1">
                          {p.name}
                          {p.captain ? <span className="ml-2 text-[10px] font-bold text-[#e9a928]">(C)</span> : null}
                          {p.keeper ? <span className="ml-1 text-[10px] font-bold text-[#65c18c]">(WK)</span> : null}
                          {p.stats && (p.stats.batRuns || p.stats.wickets) ? (
                            <span className="mt-0.5 block text-[10px] text-[#6f7c8c]">{p.stats.matches} M · {p.stats.batRuns} runs · {p.stats.wickets} wkts</span>
                          ) : null}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-[#8995a5]">{p.role}</span>
                      </li>
                    ))
                  )}
                </ul>
              </article>
            ))}
          </div>
        )}
      </div>

      {editing ? <TeamEditor team={editing} saving={saving} onClose={() => setEditing(null)} onSave={saveTeam} /> : null}
    </main>
  )
}

function TeamEditor({ team, saving, onClose, onSave }: { team: Team; saving: boolean; onClose: () => void; onSave: (t: Team) => void }) {
  const [draft, setDraft] = useState<Team>({ ...team, players: [...team.players] })
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [profileId, setProfileId] = useState<string | null>(null)
  const [logoUploading, setLogoUploading] = useState(false)
  const [logoError, setLogoError] = useState<string | null>(null)

  async function uploadLogo(file: File) {
    setLogoUploading(true)
    setLogoError(null)
    try {
      const body = new FormData()
      body.append('file', file)
      body.append('teamId', draft.id)
      const res = await fetch('/api/team-logo', { method: 'POST', body })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Upload failed.')
      setField('logoUrl', data.url as Team['logoUrl'])
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      setLogoUploading(false)
    }
  }

  function setField<K extends keyof Team>(key: K, value: Team[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }
  function updatePlayer(id: string, patch: Partial<Player>) {
    setDraft((d) => ({ ...d, players: d.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) }))
  }
  function toggleUnique(id: string, key: 'captain' | 'keeper') {
    setDraft((d) => ({ ...d, players: d.players.map((p) => ({ ...p, [key]: p.id === id ? !p[key] : false })) }))
  }
  const {data: directory=[]}=useSWR<Player[]>('/api/players',fetcher)
  const available=directory.filter(player=>!draft.players.some(p=>p.id===player.id||p.name.trim().toLowerCase()===player.name.trim().toLowerCase()))
  function addPlayer() {
    setDraft((d) => ({ ...d, players: [...d.players, newPlayer()] }))
  }
  function removePlayer(id: string) {
    setDraft((d) => ({ ...d, players: d.players.filter((p) => p.id !== id) }))
  }
  function reorder(from: number, to: number) {
    if (from === to) return
    setDraft((d) => {
      const next = [...d.players]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return { ...d, players: next }
    })
  }

  const valid = draft.name.trim() && draft.shortName.trim() && draft.players.every((p) => p.name.trim())

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Edit team">
      <div className="my-6 w-full max-w-2xl border border-[#29313c] bg-[#111923]">
        <div className="flex items-center justify-between border-b border-[#29313c] bg-[#1a2230] px-4 py-3">
          <b className="tracking-[.14em] text-[#f1ba4b]">{team.name ? 'EDIT TEAM' : 'NEW TEAM'}</b>
          <button onClick={onClose} aria-label="Close" className="text-[#8995a5]"><X size={18} /></button>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_88px]">
            <Field label="TEAM NAME"><input value={draft.name} onChange={(e) => setField('name', e.target.value)} placeholder="New Zealand" className="h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white" /></Field>
            <Field label="SHORT NAME"><input value={draft.shortName} onChange={(e) => setField('shortName', e.target.value.toUpperCase())} placeholder="NZ" maxLength={4} className="h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm uppercase text-white" /></Field>
            <Field label="COLOR"><input type="color" value={draft.color} onChange={(e) => setField('color', e.target.value)} className="h-10 w-full border border-[#394556] bg-[#182231]" /></Field>
          </div>

          <div className="mt-3">
            <span className="mb-1 block text-[10px] font-bold text-[#8995a5]">TEAM LOGO</span>
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center border border-[#394556] bg-[#182231]" style={{ backgroundColor: draft.logoUrl ? undefined : draft.color }}>
                {draft.logoUrl ? <img src={draft.logoUrl} alt={`${draft.name || 'Team'} logo preview`} className="h-full w-full object-contain p-1" /> : <Shield size={20} className="text-white/70" aria-hidden="true" />}
              </div>
              <label className={`flex h-10 items-center gap-2 border border-[#394556] px-3 text-xs font-bold ${logoUploading ? 'cursor-not-allowed text-[#5d6b7d]' : 'cursor-pointer text-[#8fb7e6] hover:border-[#8fb7e6]'}`}>
                <ImageUp size={14} aria-hidden="true" />
                {logoUploading ? 'UPLOADING…' : draft.logoUrl ? 'REPLACE LOGO' : 'UPLOAD LOGO'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="sr-only"
                  disabled={logoUploading}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = '' }}
                />
              </label>
              {draft.logoUrl ? (
                <button type="button" onClick={() => setField('logoUrl', undefined)} className="h-10 border border-[#583036] px-3 text-xs font-bold text-[#ff7382]">REMOVE</button>
              ) : null}
            </div>
            {logoError ? <p className="mt-1.5 text-[11px] text-[#ff7382]">{logoError}</p> : <p className="mt-1.5 text-[11px] text-[#6f7c8c]">PNG, JPG, WEBP, or SVG · up to 2MB. Shown on the score bug, 3D intro, and winner graphics.</p>}
          </div>

          <div className="mt-5 flex items-center justify-between">
            <h2 className="text-[10px] font-bold tracking-[.18em] text-[#8995a5]">SQUAD · BATTING ORDER ({draft.players.length})</h2>
            <button onClick={addPlayer} className="flex items-center gap-1.5 border border-[#394556] px-2 py-1.5 text-xs font-bold"><UserPlus size={13} /> ADD PLAYER</button>
          </div>

          <select aria-label="Add saved player to squad" className="mt-3 h-11 w-full border border-[#394556] bg-[#182231] px-2 text-sm" value="" disabled={!available.length} onChange={e=>{
            const player=available.find(p=>p.id===e.target.value)
            if(player)setDraft(d=>({...d,players:[...d.players,{...player,captain:false,keeper:false}]}))
          }}><option value="" disabled>{available.length?'Add player from database…':'No other saved players'}</option>{available.map(p=><option value={p.id} key={p.id}>{p.name} · {p.country||p.role}</option>)}</select>
          <ul className="mt-2 flex flex-col gap-2">
            {draft.players.map((p, i) => (
              <li
                key={p.id}
                draggable
                onDragStart={() => setDragIndex(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragIndex !== null) reorder(dragIndex, i); setDragIndex(null) }}
                className="flex flex-wrap items-center gap-2 border border-[#29313c] bg-[#182231] p-2"
              >
                <span className="cursor-grab text-[#4d5d71]" aria-hidden="true"><GripVertical size={16} /></span>
                <span className="w-5 text-center text-xs text-[#8995a5]">{i + 1}</span>
                <select aria-label={`Select saved player for position ${i+1}`} className="h-9 min-w-0 max-w-full flex-1 border border-[#394556] bg-[#0f1721] px-2 text-sm" value="" disabled={!available.length} onChange={event=>{
                  const replacement=available.find(candidate=>candidate.id===event.target.value)
                  if(replacement)setDraft(d=>({...d,players:d.players.map(slot=>slot.id===p.id?{...replacement,captain:slot.captain,keeper:slot.keeper}:slot)}))
                }}><option value="" disabled>{available.length?'Choose saved player…':'No saved alternatives'}</option>{available.map(candidate=><option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select>
                <input aria-label={`Player ${i+1} name`} value={p.name} onChange={(e) => updatePlayer(p.id, { name: e.target.value })} placeholder={`Player ${i + 1}`} className="h-9 min-w-40 flex-1 border border-[#394556] bg-[#0f1721] px-2 text-sm text-white" />
                <select value={p.role} onChange={(e) => updatePlayer(p.id, { role: e.target.value as PlayerRole })} className="h-9 border border-[#394556] bg-[#0f1721] px-2 text-xs text-white">
                  {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <button onClick={() => toggleUnique(p.id, 'captain')} className={`h-9 px-2 text-[11px] font-bold ${p.captain ? 'bg-[#e9a928] text-[#111923]' : 'border border-[#394556] text-[#8995a5]'}`}>C</button>
                <button onClick={() => toggleUnique(p.id, 'keeper')} className={`h-9 px-2 text-[11px] font-bold ${p.keeper ? 'bg-[#65c18c] text-[#111923]' : 'border border-[#394556] text-[#8995a5]'}`}>WK</button>
                <button onClick={() => setProfileId(p.id)} aria-label="Edit player profile" title="Player profile & records" className="flex h-9 items-center gap-1 border border-[#394556] px-2 text-[11px] font-bold text-[#8fb7e6]"><IdCard size={14} /> PROFILE</button>
                <button onClick={() => removePlayer(p.id)} aria-label="Remove player" className="h-9 px-2 text-[#ff7382]"><Trash2 size={14} /></button>
              </li>
            ))}
            {draft.players.length === 0 ? <li className="border border-dashed border-[#29313c] py-6 text-center text-xs text-[#8995a5]">Add players to build the batting order. Drag to reorder.</li> : null}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[#29313c] p-4">
          <button onClick={onClose} className="h-11 border border-[#394556] font-bold">CANCEL</button>
          <button disabled={!valid || saving} onClick={() => onSave(draft)} className={`flex h-11 items-center justify-center gap-2 font-bold ${valid && !saving ? 'bg-[#e9a928] text-[#111923]' : 'cursor-not-allowed bg-[#3a3625] text-[#7d7660]'}`}><Save size={15} /> {saving ? 'SAVING…' : 'SAVE TEAM'}</button>
        </div>
      </div>

      {profileId ? (
        <PlayerProfile
          player={draft.players.find((p) => p.id === profileId)!}
          onClose={() => setProfileId(null)}
          onSave={(patch) => { updatePlayer(profileId, patch); setProfileId(null) }}
        />
      ) : null}
    </div>
  )
}

function PlayerProfile({ player, onClose, onSave }: { player: Player; onClose: () => void; onSave: (patch: Partial<Player>) => void }) {
  const [draft, setDraft] = useState<Player>({ ...player, stats: { ...emptyStats(), ...player.stats } })
  const stats = draft.stats!
  function set<K extends keyof Player>(key: K, value: Player[K]) { setDraft((d) => ({ ...d, [key]: value })) }
  function setStat(key: keyof CareerStats, value: number | string) {
    setDraft((d) => ({ ...d, stats: { ...d.stats!, [key]: value } }))
  }
  const batStats: [keyof CareerStats, string][] = [['matches', 'Matches'], ['batRuns', 'Runs'], ['batAvg', 'Average'], ['batSR', 'Strike Rate'], ['highScore', 'High Score'], ['hundreds', '100s'], ['fifties', '50s']]
  const bowlStats: [keyof CareerStats, string][] = [['wickets', 'Wickets'], ['bowlAvg', 'Average'], ['economy', 'Economy'], ['fiveWickets', '5W Hauls']]

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Player profile and records">
      <div className="my-6 w-full max-w-xl border border-[#29313c] bg-[#111923]">
        <div className="flex items-center justify-between border-b border-[#29313c] bg-[#1a2230] px-4 py-3">
          <b className="flex items-center gap-2 tracking-[.14em] text-[#8fb7e6]"><IdCard size={16} /> PLAYER PROFILE</b>
          <button onClick={onClose} aria-label="Close profile" className="text-[#8995a5]"><X size={18} /></button>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="NAME"><input value={draft.name} onChange={(e) => set('name', e.target.value)} className="h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white" /></Field>
            <Field label="JERSEY #"><input type="number" value={draft.jersey ?? ''} onChange={(e) => set('jersey', e.target.value ? Number(e.target.value) : undefined)} className="h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white" /></Field>
            <Field label="COUNTRY"><input value={draft.country ?? ''} onChange={(e) => set('country', e.target.value)} placeholder="India" className="h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white" /></Field>
            <Field label="ROLE">
              <select value={draft.role} onChange={(e) => set('role', e.target.value as PlayerRole)} className="h-10 w-full border border-[#394556] bg-[#182231] px-2 text-xs text-white">
                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </Field>
            <Field label="BATTING STYLE">
              <select value={draft.battingStyle} onChange={(e) => set('battingStyle', e.target.value as Player['battingStyle'])} className="h-10 w-full border border-[#394556] bg-[#182231] px-2 text-xs text-white">
                {BATTING_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="BOWLING STYLE">
              <select value={draft.bowlingStyle} onChange={(e) => set('bowlingStyle', e.target.value as Player['bowlingStyle'])} className="h-10 w-full border border-[#394556] bg-[#182231] px-2 text-xs text-white">
                {BOWLING_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>

          <h3 className="mt-5 text-[10px] font-bold tracking-[.18em] text-[#e9a928]">CAREER BATTING</h3>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {batStats.map(([k, l]) => (
              <StatField key={k} label={l} value={stats[k] as number} onChange={(v) => setStat(k, v)} />
            ))}
          </div>

          <h3 className="mt-5 text-[10px] font-bold tracking-[.18em] text-[#65c18c]">CAREER BOWLING</h3>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {bowlStats.map(([k, l]) => (
              <StatField key={k} label={l} value={stats[k] as number} onChange={(v) => setStat(k, v)} />
            ))}
            <Field label="BEST BOWLING"><input value={stats.bestBowling} onChange={(e) => setStat('bestBowling', e.target.value)} placeholder="5/24" className="h-9 w-full border border-[#394556] bg-[#182231] px-2 text-sm text-white" /></Field>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[#29313c] p-4">
          <button onClick={onClose} className="h-11 border border-[#394556] font-bold">CANCEL</button>
          <button disabled={!draft.name.trim()} onClick={() => onSave(draft)} className={`flex h-11 items-center justify-center gap-2 font-bold ${draft.name.trim() ? 'bg-[#8fb7e6] text-[#111923]' : 'cursor-not-allowed bg-[#2b3746] text-[#5d6b7d]'}`}><Save size={15} /> SAVE PROFILE</button>
        </div>
      </div>
    </div>
  )
}

function StatField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return <Field label={label}><input type="number" step="any" value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-9 w-full border border-[#394556] bg-[#182231] px-2 text-sm text-white" /></Field>
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block text-[10px] font-bold text-[#8995a5]"><span className="mb-1 block">{label}</span>{children}</label>
}
