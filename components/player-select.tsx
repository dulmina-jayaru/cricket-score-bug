'use client'

import { useState } from 'react'
import useSWR from 'swr'
import type { Team, Player } from '@/lib/cricket'

const fetcher = (url:string) => fetch(url).then(r=>r.json())
const normalize = (name:string) => name.trim().toLowerCase()
const field = 'h-11 w-full min-w-0 border border-[#394556] bg-[#182231] px-2 text-base font-normal text-[#e9edf2]'

export function PlayerSelect({ label, team, value, onChange, exclude = [], optional = false }: {
  label: string; team: string; value: string; onChange: (name:string)=>void; exclude?: string[]; optional?:boolean
}) {
  const {data:teams=[]}=useSWR<Team[]>('/api/teams',fetcher)
  const {data:players=[]}=useSWR<Player[]>('/api/players',fetcher)
  const [manual,setManual]=useState(false)
  const [draft,setDraft]=useState('')
  const squad=teams.find(t=>normalize(t.shortName)===normalize(team))?.players??[]
  const blocked = new Set(exclude.map(normalize))
  const seen = new Set(blocked)
  if(value)seen.add(normalize(value))
  function options(list:Player[]) {
    return list.flatMap(p=>{
      const key=normalize(p.name)
      if(!key||seen.has(key))return []
      seen.add(key)
      return [<option key={key} value={p.name}>{p.name}{p.keeper?' (WK)':''}</option>]
    })
  }
  const primary=options(squad)
  const others=options([...players,...teams.flatMap(t=>t.players)].sort((a,b)=>a.name.localeCompare(b.name)))
  const valid=draft.trim()&&!blocked.has(normalize(draft))
  function apply(){if(valid){onChange(draft.trim());setManual(false)}}
  return <div className="grid min-w-0 gap-1">
    <label className="grid min-w-0 gap-1 text-xs font-bold tracking-wide text-[#aeb8c5]">{label}
      <select aria-label={label} className={field} value={value} required={!optional} onChange={e=>{
        if(e.target.selectedOptions[0].dataset.manual){e.target.value=value;setDraft('');setManual(true);return}
        setManual(false);onChange(e.target.value)
      }}>
        <option value="" disabled={!optional}>{optional?'Not recorded':'Select player…'}</option>
        {value&&<option value={value}>{value}</option>}
        {!!primary.length&&<optgroup label={`${team} squad`}>{primary}</optgroup>}
        {!!others.length&&<optgroup label="Other saved players">{others}</optgroup>}
        <option data-manual="true">Enter another name…</option>
      </select>
    </label>
    {manual&&<div className="flex min-w-0 gap-1">
      <input autoFocus aria-label={`Custom ${label}`} placeholder="Player name" className={field} value={draft} maxLength={80} ref={input=>{input?.setCustomValidity(valid?'Choose Use to confirm this name.':'Enter an available player name.')}} required onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();apply()}}}/>
      <button type="button" disabled={!valid} className="px-2 text-sm font-bold text-[#e9a928] disabled:opacity-50" onClick={apply}>USE</button>
      <button type="button" className="text-sm" onClick={()=>setManual(false)}>Cancel</button>
    </div>}
  </div>
}
