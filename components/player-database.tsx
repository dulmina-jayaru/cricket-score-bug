'use client'

import {useState} from 'react'
import useSWR from 'swr'
import {ArrowLeft, Pencil, Plus, Search} from 'lucide-react'
import {newPlayer,ROLES,type Player} from '@/lib/cricket'
import type {MatchPerformance} from '@/app/api/performances/route'
import {PlayerEditor,Portrait,statNames} from './player-editor'

async function fetcher(url:string){
  const response=await fetch(url,{cache:'no-store'})
  if(!response.ok)throw Error('Unable to load records')
  return response.json()
}
const roleLabel=(p:Player)=>ROLES.find(r=>r.value===p.role)?.label
const control='h-10 min-w-0 w-full rounded border border-[#394556] bg-[#182231] px-2 text-sm'

export function PlayerDatabase(){
  const {data:players=[],error,isLoading,mutate}=useSWR<Player[]>('/api/players',fetcher)
  const [query,search]=useState('')
  const [country,setCountry]=useState('')
  const [role,setRole]=useState('')
  const [id,select]=useState('')
  const [edit,setEdit]=useState<Player>()
  const filtered=players.filter(p=>(!country||p.country===country)&&(!role||p.role===role)&&`${p.name} ${p.country??''} ${p.jersey??''}`.toLowerCase().includes(query.trim().toLowerCase()))
  const current=filtered.find(p=>p.id===id)??filtered[0]
  function reset(){search('');setRole('');setCountry('')}
  return <main className="min-h-dvh bg-[#0b1018] text-[#e9edf2]">
    <header className="flex items-center justify-between border-b border-[#29313c] bg-[#111923] px-3 py-3 sm:px-6">
      <div className="flex items-center gap-3"><a href="/" aria-label="Back to control" className="rounded border border-[#394556] p-2"><ArrowLeft size={18}/></a><h1 className="font-condensed text-xl font-bold uppercase tracking-wide sm:text-2xl">Player database</h1></div>
      <button onClick={()=>setEdit(newPlayer())} className="flex items-center rounded bg-[#65c18c] px-3 py-2 text-sm font-bold text-[#0b1018]"><Plus size={17}/> New player</button>
    </header>
    <div className="mx-auto grid max-w-7xl md:grid-cols-[17rem_minmax(0,1fr)] lg:grid-cols-[21rem_minmax(0,1fr)]">
      <aside className="min-w-0 border-[#29313c] bg-[#111923] md:h-[calc(100dvh-65px)] md:border-r md:overflow-y-auto">
        <div className="sticky top-0 z-10 grid grid-cols-2 gap-2 bg-[#111923] p-3">
          <label className="col-span-2 flex items-center rounded border border-[#394556] bg-[#0b1018] px-3 focus-within:border-[#65c18c]"><Search size={16}/><input aria-label="Search players" type="search" className="h-10 min-w-0 flex-1 px-2 text-sm outline-none" placeholder="Search name or jersey" value={query} onChange={e=>search(e.target.value)}/></label>
          <select className={control} aria-label="Country" value={country} onChange={e=>setCountry(e.target.value)}><option value="">All countries</option>{[...new Set(players.map(p=>p.country))].sort().map(c=>c&&<option key={c}>{c}</option>)}</select>
          <select className={control} aria-label="Role" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option>{ROLES.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select>
          <select aria-label="Select saved player" className={`${control} col-span-2`} value={current?.id??''} onChange={e=>select(e.target.value)}><option value="" disabled>Choose player</option>{filtered.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
        <div className="hidden md:block"><p className="px-4 pb-2 text-xs font-semibold uppercase tracking-widest text-[#aeb8c5]">Players · {filtered.length}</p>{filtered.map(p=><button key={p.id} aria-pressed={current===p} onClick={()=>select(p.id)} className="flex w-full items-center gap-3 border-t border-[#29313c] px-4 py-3 text-left hover:bg-[#182231] aria-pressed:bg-[#65c18c]/15 aria-pressed:text-[#65c18c]"><Portrait player={p} small/><span className="min-w-0"><b className="block truncate">{p.name}</b><span className="text-sm text-[#aeb8c5]">{p.country} · {roleLabel(p)}</span></span></button>)}</div>
      </aside>
      <section className="min-w-0 p-3 md:p-5 lg:p-8">
        {error?<button onClick={()=>mutate()}>Could not load players. Retry</button>:isLoading?'Loading players…':current?<Profile player={current} edit={()=>setEdit(current)}/>:<div role="status">{players.length?<><p>No matching players.</p><button onClick={reset} className="text-[#65c18c]">Clear filters</button></>:'Add your first player to get started.'}</div>}
      </section>
    </div>
    {edit&&<PlayerEditor player={edit} existing={players.some(p=>p.id===edit.id)} close={()=>setEdit(undefined)} done={async saved=>{await mutate();reset();select(saved);setEdit(undefined)}}/>}
  </main>
}

function Profile({player:p,edit}:{player:Player;edit:()=>void}){
  const {data:history=[],error,isLoading}=useSWR<MatchPerformance[]>(`/api/performances?playerId=${encodeURIComponent(p.id)}`,fetcher)
  return <div className="grid min-w-0 gap-5">
    <div className="flex flex-wrap items-center gap-4 rounded-md border border-[#29313c] bg-[#111923] p-4 lg:gap-6">
      <Portrait player={p}/>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold uppercase tracking-wider text-[#65c18c]">{p.country}{p.jersey!=null?` · #${p.jersey}`:''}</p><button onClick={edit} className="flex items-center gap-1 rounded border border-[#394556] px-2 py-1 text-sm hover:bg-[#182231]"><Pencil size={14}/> Edit<span className="hidden lg:inline">profile</span></button></div>
        <h2 className="font-condensed text-3xl font-bold uppercase leading-tight break-words lg:text-5xl">{p.name}</h2>
        <p className="text-base font-medium text-[#e9a928]">{roleLabel(p)}</p>
        <p className="mt-2 text-sm text-[#aeb8c5]">{[p.battingStyle,p.bowlingStyle==='None'?null:p.bowlingStyle].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
    <section><h3 className="mb-2 font-condensed text-xl font-bold uppercase tracking-wide">Career statistics</h3>
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-[#29313c] bg-[#29313c] sm:grid-cols-4">{statNames.map(([key,label])=><div key={key} className="flex flex-col-reverse bg-[#111923] px-3 py-2 lg:p-4"><dt className="text-sm text-[#aeb8c5]">{label}</dt><dd className="font-condensed text-2xl font-semibold tabular-nums lg:text-3xl">{p.stats?.[key]??'—'}</dd></div>)}</dl>
    </section>
    <section><h3 className="mb-2 font-condensed text-xl font-bold uppercase tracking-wide">Match history</h3>
      {error?'Could not load match history.':isLoading?'Loading records…':history.length?history.map(({id,matchId,performance:s,playedAt})=><article key={id} className="mb-2 rounded border border-[#29313c] bg-[#111923] p-3 text-sm"><div className="flex flex-wrap justify-between"><b className="break-all">{matchId}</b><time>{new Date(playedAt).toLocaleDateString()}</time></div><p className="text-[#aeb8c5]">{s.batRuns??0} runs off {s.batBalls??0} balls · {s.bowlWickets??0} wickets for {s.bowlRuns??0} runs</p></article>):<p className="rounded border border-[#29313c] p-4 text-sm text-[#aeb8c5]">No match records for this player yet.</p>}
    </section>
    {p.imageUrl?.startsWith('/players/')&&<p className="text-sm text-[#aeb8c5]">Portrait: <a className="underline" href="https://www.cricbuzz.com/">Cricbuzz</a></p>}
  </div>
}
