'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, Copy, ExternalLink } from 'lucide-react'
import { YoutubeControls } from '@/components/youtube-controls'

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
  return <main className="min-h-screen bg-bug-navy font-sans text-bug-cream"><div className="mx-auto max-w-5xl px-5 py-7">
    <a className="inline-flex items-center gap-2 text-bug-gold" href="/"><ArrowLeft size={16}/> Cricket Control</a>
    <h1 className="my-5 font-condensed text-4xl font-bold uppercase">Stream & live data</h1>
    <div className="grid items-start gap-5 md:grid-cols-2"><YoutubeControls/>
      <div className="grid min-w-0 gap-5 border border-current/20 p-5">
        <Share label="Standalone graphics overlay" text={origin+'/overlay'} link/>
        <p>Use the published site URLs for external access. The overlay follows your program graphics and score.</p>
        <Share label="Public live API · JSON" text={feed} link/>
        <p>GET the latest match every 5 seconds. Each innings includes all deliveries in order, including extras. Replace the snapshot on each update to reflect corrections.</p>
        <Share label="Website example" text={`<div id="live-score"></div>\n<script>\nasync function refreshScore() {\n  try {\n    const r = await fetch(${JSON.stringify(feed)});\n    if (!r.ok) return;\n    const match = await r.json();\n    const s = match.innings.at(-1);\n    const last = s.deliveries.at(-1);\n    document.getElementById('live-score').textContent =\n      match.result || s.batting + ' ' + s.runs + '/' + s.wickets +\n      ' (' + s.overs + ' ov)' +\n      (last ? ' · ' + last.type + ': ' + last.runs : '');\n  } finally { setTimeout(refreshScore, 5000); }\n}\nrefreshScore();\n</script>`}/>
      </div>
    </div>
  </div></main>
}
