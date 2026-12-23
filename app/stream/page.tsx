'use client'

import { useEffect, useState } from 'react'
import useSWR from 'swr'
import { matchLinks } from '@/lib/match-links'
import { ArrowLeft, Copy, ExternalLink } from 'lucide-react'

function Share({label,text,link=false}:{label:string;text:string;link?:boolean}) {
  const [note,setNote]=useState('Copy')
  return <div className="grid gap-2">
    <div className="flex items-center justify-between"><strong>{label}</strong><button className="flex cursor-pointer items-center gap-2 text-bug-gold" onClick={async()=>{
      try {await navigator.clipboard.writeText(text);setNote('Copied')}catch{setNote('Select text manually')}
      setTimeout(()=>setNote('Copy'),2500)
    }}><Copy size={15}/>{note}</button></div>
    {link?<a className="flex items-center justify-between border border-current/20 p-3 wrap-anywhere" target="_blank" rel="noreferrer" href={text}>{text}<ExternalLink size={16} className="shrink-0"/></a>:<pre className="overflow-auto border border-current/20 p-3 font-mono text-sm select-all">{text}</pre>}
  </div>
}

export default function StreamPage(){
  const [origin,setOrigin]=useState('')
  const {data:directory}=useSWR('/api/matches',async url=>{
    const response=await fetch(url)
    if(!response.ok) throw new Error('Match directory unavailable')
    return response.json() as Promise<{current?:string;matches:{id:string;name:string;updated:string}[]}>
  },{refreshInterval:15000})
  useEffect(()=>{
    setOrigin(location.origin)
    setFilter(new URLSearchParams(location.search).get('matchId')??'')
  },[])
  const feed=origin+'/api/live'
  const [section,setSection]=useState('all')
  const [filter,setFilter]=useState('')
  const [player,setPlayer]=useState('')
  const tournament=['tournament','standings','fixtures','leaderboard'].includes(section)
  const index=['matches','tournaments'].includes(section)
  const params=new URLSearchParams()
  const pinned=!index&&!tournament&&filter.trim()
  const endpoint=pinned?origin+matchLinks(pinned)[section]:section==='matches'?origin+'/api/matches':feed
  if(!pinned&&section!=='all'&&section!=='matches')params.set('feed',section)
  if(tournament&&filter.trim())params.set('tournamentId',filter.trim())
  if(section==='players'&&player.trim())params.set('player',player.trim())
  return <main className="min-h-screen bg-bug-navy font-sans text-bug-cream"><div className="mx-auto max-w-5xl px-5 py-7">
    <a className="inline-flex items-center gap-2 text-bug-gold" href="/"><ArrowLeft size={16}/> Cricket Control</a>
    <h1 className="my-5 font-condensed text-4xl font-bold uppercase">Stream & live data</h1>
    <div className="grid items-start gap-5 md:grid-cols-2"><section className="grid gap-4 border border-current/20 p-5">
      <h2 className="text-xl font-bold">YouTube Live</h2>
      <p>Stream and score from one phone. In Cricket Control, choose the Program camera, then open YouTube and enter your HLS key.</p>
      <a href="/#program" className="bg-bug-gold p-3 text-center font-bold text-bug-navy">Open Program in Cricket Control</a>
    </section>
      <div className="grid min-w-0 gap-5 border border-current/20 p-5">
        <Share label="Standalone graphics overlay" text={origin+'/overlay'} link/>
        <p>All links require Admin access. External clients must use HTTP Basic over HTTPS. Keep credentials on your server, never in links or browser scripts.</p>
        <label className="grid gap-2 font-bold">Feed
          <select className="border border-current/30 bg-bug-navy p-2 text-bug-cream" value={section} onChange={e=>{if(tournament!==['tournament','standings','fixtures','leaderboard'].includes(e.target.value))setFilter('');setSection(e.target.value)}}>
            {Object.entries({all:'Full match & tournament',score:'Live scoreboard',match:'Match details',players:'Player scores & wickets',teams:'Teams & squads',innings:'Innings scorecards',deliveries:'Ball by ball',analytics:'Match analytics',program:'On-air graphic',tournament:'Tournament details',fixtures:'Fixtures',standings:'Standings',leaderboard:'Tournament player totals',matches:'Match directory',tournaments:'Tournament directory'}).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {!index&&!tournament&&<label className="grid min-w-0 gap-2 font-bold">Match
          <select className="w-full min-w-0 border border-current/30 bg-bug-navy p-2 text-bug-cream" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="">Follow latest match</option>
            {filter&&!directory?.matches.some(m=>m.id===filter)&&<option value={filter}>{filter}</option>}
            {directory?.matches.map(m=><option key={m.id} value={m.id}>{m.name} · {new Date(m.updated).toLocaleDateString()} · {m.id.slice(0,8)}</option>)}
          </select>
        </label>}
        {!index&&<label className="grid gap-1">{tournament?'Tournament':'Match'} ID (optional)<input maxLength={150} className="border border-current/30 p-2" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Follow the current match"/></label>}
        {section==='players'&&<label className="grid gap-1">Player name or ID<input className="border border-current/30 p-2" value={player} onChange={e=>setPlayer(e.target.value)} placeholder="All match players"/></label>}
        <Share label={pinned?'Pinned match API · JSON':'Live API · JSON'} text={endpoint+(params.size?'?'+params:'')} link/>
        <p>Poll every 5 seconds. A pinned URL stays with that match when a new game starts. Find older matches in <a className="underline text-bug-gold" href="/history">History</a>.</p>
        <Share label="Same-site example · latest score (signed in)" text={`<div id="live-score"></div>\n<script>\nasync function refreshScore() {\n  try {\n    const r = await fetch(${JSON.stringify(feed)});\n    if (!r.ok) return;\n    const match = await r.json();\n    const s = match.innings.at(-1);\n    const last = s.deliveries.at(-1);\n    document.getElementById('live-score').textContent =\n      match.result || s.batting + ' ' + s.runs + '/' + s.wickets +\n      ' (' + s.overs + ' ov)' +\n      (last ? ' · ' + last.type + ': ' + last.runs : '');\n  } finally { setTimeout(refreshScore, 5000); }\n}\nrefreshScore();\n</script>`}/>
      </div>
    </div>
  </div></main>
}
