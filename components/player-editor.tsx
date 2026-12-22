'use client'

import {useEffect,useRef,useState} from 'react'
import {X,Trash2} from 'lucide-react'
import {BATTING_STYLES,BOWLING_STYLES,ROLES,emptyStats,type Player} from '@/lib/cricket'

export const statNames=[['matches','Matches'],['batRuns','Runs'],['batAvg','Bat average'],['batSR','Strike rate'],['highScore','High score'],['hundreds','100s'],['fifties','50s'],['wickets','Wickets'],['bowlAvg','Bowl average'],['economy','Economy'],['bestBowling','Best bowling'],['fiveWickets','5-wicket hauls']] as const

export function Portrait({player,small=false}:{player:Player;small?:boolean}){
  const [failed,setFailed]=useState('')
  const src=player.imageUrl
  const size=small?'size-11 rounded-full':'size-24 rounded-md sm:size-32 lg:size-40'
  return src&&failed!==src&&/^(https:\/\/|\/players\/)/.test(src)?<img className={`${size} shrink-0 object-cover`} src={src} alt={small?'':player.name} referrerPolicy="no-referrer" onError={()=>setFailed(src)}/>:<span aria-hidden className={`${size} grid shrink-0 place-items-center bg-[#29313c] font-bold text-[#65c18c]`}>{player.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()||'—'}</span>
}

export function PlayerEditor({player,existing,close,done}:{player:Player;existing:boolean;close:()=>void;done:(id:string)=>Promise<void>}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [draft,set]=useState(player)
  const [busy,pending]=useState(false)
  const [error,report]=useState('')
  useEffect(()=>{dialog.current?.showModal()},[])
  async function submit(remove=false){
    if(busy||remove&&!confirm(`Delete ${player.name} from the directory? Squad entries will remain.`))return
    pending(true);report('')
    try{
      const res=await fetch(remove?`/api/players?id=${encodeURIComponent(player.id)}`:'/api/players',remove?{method:'DELETE'}:{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
      if(!res.ok){report((await res.json()).error||'Unable to update player.');return}
      await done(remove?'':player.id)
    }catch{report('Unable to update the directory. Check your connection and retry.')}finally{pending(false)}
  }
  return <dialog ref={dialog} aria-labelledby="edit-heading" onCancel={e=>{e.preventDefault();if(!busy)close()}} className="m-auto max-h-[92dvh] w-[94vw] max-w-2xl overflow-y-auto rounded-lg border border-[#394556] bg-[#111923] text-[#e9edf2] backdrop:bg-[#0b1018]/80">
    <form onSubmit={e=>{e.preventDefault();submit()}}>
      <header className="sticky top-0 flex items-center justify-between border-b border-[#29313c] bg-[#111923] px-5 py-3"><h2 id="edit-heading" className="font-condensed text-2xl font-bold uppercase">{existing?'Edit profile':'New player'}</h2><button type="button" disabled={busy} onClick={close} aria-label="Close editor"><X size={20}/></button></header>
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-3 p-5 text-sm text-[#aeb8c5] [&_input]:mt-1 [&_input]:h-10 [&_input]:w-full [&_input]:rounded [&_input]:border [&_input]:border-[#394556] [&_input]:bg-[#182231] [&_input]:px-2 [&_input]:text-[#e9edf2] [&_select]:mt-1 [&_select]:h-10 [&_select]:w-full [&_select]:rounded [&_select]:border [&_select]:border-[#394556] [&_select]:bg-[#182231] [&_select]:px-2 [&_select]:text-[#e9edf2] [&_label]:min-w-0">
        <div className="col-span-2 flex items-center gap-3"><Portrait small player={draft}/><label className="flex-1">Photo URL<input type="text" maxLength={2048} placeholder="https://…" value={draft.imageUrl??''} onChange={e=>set({...draft,imageUrl:e.target.value.trim()})}/></label></div>
        <label>Full name<input required maxLength={80} value={draft.name} onChange={e=>set({...draft,name:e.target.value})}/></label>
        <label>Country<input maxLength={80} value={draft.country??''} onChange={e=>set({...draft,country:e.target.value})}/></label>
        <label>Jersey number<input type="number" min={0} max={999} value={draft.jersey??''} onChange={e=>set({...draft,jersey:e.target.value===''?undefined:Number(e.target.value)})}/></label>
        <label>Role<select value={draft.role} onChange={e=>set({...draft,role:e.target.value as Player['role']})}>{ROLES.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select></label>
        {(['battingStyle','bowlingStyle'] as const).map(key=><label key={key}>{key==='battingStyle'?'Batting style':'Bowling style'}<select value={draft[key]??''} onChange={e=>set({...draft,[key]:e.target.value||undefined})}><option value="">Not set</option>{(key==='battingStyle'?BATTING_STYLES:BOWLING_STYLES).map(s=><option key={s}>{s}</option>)}</select></label>)}
        <h3 className="col-span-2 mt-2 font-semibold text-[#65c18c]">Career statistics</h3>
        <div className="col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-4">{statNames.map(([key,label])=><label key={key}>{label}<input required type={key==='bestBowling'?'text':'number'} min={0} step={['batAvg','batSR','bowlAvg','economy'].includes(key)?'any':1} defaultValue={player.stats?.[key]??emptyStats()[key]} onChange={e=>set({...draft,stats:{...emptyStats(),...draft.stats,[key]:key==='bestBowling'?e.target.value:Number(e.target.value)}})}/></label>)}</div>
      </fieldset>
      <footer className="sticky bottom-0 border-t border-[#29313c] bg-[#111923] p-4">{error&&<p className="mb-2" role="alert">{error}</p>}<div className="flex justify-end gap-3">{existing&&<button className="mr-auto" type="button" disabled={busy} aria-label="Delete player" onClick={()=>submit(true)}><Trash2 size={18}/></button>}<button type="button" disabled={busy} onClick={close}>Cancel</button><button disabled={busy||!draft.name.trim()} className="rounded bg-[#65c18c] px-4 py-2 font-bold text-[#0b1018] disabled:opacity-50">{busy?'Working…':'Save player'}</button></div></footer>
    </form>
  </dialog>
}
