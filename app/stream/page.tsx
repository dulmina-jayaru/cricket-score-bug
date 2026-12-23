'use client'

import { useEffect, useState } from 'react'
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
  useEffect(()=>setOrigin(location.origin),[])
  const feed=origin+'/api/live'
  const [section,setSection]=useState('all')
  const [filter,setFilter]=useState('')
  const [player,setPlayer]=useState('')
  const tournament=['tournament','standings','fixtures','leaderboard'].includes(section)
  const index=['matches','tournaments'].includes(section)
  const params=new URLSearchParams()
  if(section!=='all')params.set('feed',section)
  if(filter.trim()&&!index)params.set(tournament?'tournamentId':'matchId',filter.trim())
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
        <p>Use the published site URLs for external access. The overlay follows your program graphics and score.</p>
        <label className="grid gap-2 font-bold">Public feed
          <select className="border border-current/30 bg-bug-navy p-2 text-bug-cream" value={section} onChange={e=>{setSection(e.target.value);setFilter('')}}>
            {Object.entries({all:'Full match & tournament',score:'Live scoreboard',match:'Match details',players:'Player scores & wickets',teams:'Teams & squads',innings:'Innings scorecards',deliveries:'Ball by ball',analytics:'Match analytics',program:'On-air graphic',tournament:'Tournament details',fixtures:'Fixtures',standings:'Standings',leaderboard:'Tournament player totals',matches:'Match directory',tournaments:'Tournament directory'}).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {!index&&<label className="grid gap-1">{tournament?'Tournament':'Match'} ID (optional)<input className="border border-current/30 p-2" value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Follow the current match"/></label>}
        {section==='players'&&<label className="grid gap-1">Player name or ID<input className="border border-current/30 p-2" value={player} onChange={e=>setPlayer(e.target.value)} placeholder="All match players"/></label>}
        <Share label="Public live API · JSON" text={feed+(params.size?'?'+params:'')} link/>
        <p>Poll every 5 seconds and replace the previous snapshot. Find IDs in the directories. Tournament feeds follow the linked competition, if any.</p>
        <Share label="Website example · latest score" text={`<div id="live-score"></div>\n<script>\nasync function refreshScore() {\n  try {\n    const r = await fetch(${JSON.stringify(feed)});\n    if (!r.ok) return;\n    const match = await r.json();\n    const s = match.innings.at(-1);\n    const last = s.deliveries.at(-1);\n    document.getElementById('live-score').textContent =\n      match.result || s.batting + ' ' + s.runs + '/' + s.wickets +\n      ' (' + s.overs + ' ov)' +\n      (last ? ' · ' + last.type + ': ' + last.runs : '');\n  } finally { setTimeout(refreshScore, 5000); }\n}\nrefreshScore();\n</script>`}/>
      </div>
    </div>
  </div></main>
}
