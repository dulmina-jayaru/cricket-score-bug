'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { PlayerSelect } from './player-select'
import { overs, resultText, type MatchState, type Team } from '@/lib/cricket'
import { setupError, type MatchSetup } from '@/lib/match-setup'

export type MatchAction = 'new' | 'end' | 'clear'
const field = 'block mt-1 h-11 w-full min-w-0 border border-[#394556] bg-[#182231] px-3 text-base text-white'
const primary = 'min-h-11 w-full bg-[#e9a928] px-3 font-bold text-[#111923] disabled:opacity-60'

export function MatchDialog({action, state, teams, pending, onClose, onConfirm, onStart, fixture}: {
  fixture?: {tournamentId:string;fixtureId:string;home:string;away:string;overs:number}
  action: MatchAction; state: MatchState; teams: Team[]; pending: boolean
  onClose: () => void; onConfirm: () => void; onStart: (match: MatchState) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [mode,setMode] = useState(action)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  function opening(batting:string,bowling:string){
    const squad=(code:string)=>teams.find(t=>t.shortName.toUpperCase()===code)?.players??[]
    const bat=squad(batting), bowl=squad(bowling)
    return {batting,bowling,maxOvers:fixture?.overs??state.maxOvers,striker:bat[0]?.name??'',nonStriker:bat[1]?.name??'',bowler:(bowl.find(p=>p.role==='bowler')??bowl[0])?.name??''}
  }
  const [setup,setSetup] = useState<MatchSetup>(fixture?opening(fixture.home,fixture.away):{batting:state.batting,bowling:state.bowling,maxOvers:state.maxOvers,striker:state.striker,nonStriker:state.nonStriker,bowler:state.bowler})
  useEffect(()=>{const el=dialog.current!; el.showModal(); return ()=>el.close()},[])
  function changeTeam(side:'batting'|'bowling', value:string){
    const players = teams.find(t=>t.shortName.toUpperCase()===value.toUpperCase())?.players ?? []
    if(side==='batting') setSetup({...setup,batting:value,striker:players[0]?.name??'',nonStriker:players[1]?.name??''})
    else setSetup({...setup,bowling:value,bowler:(players.find(p=>p.role==='bowler')??players[0])?.name??''})
  }
  async function start(){
    const invalid = setupError(setup)
    if(invalid){setError(invalid);return}
    setBusy(true);setError('')
    try {
      const response=await fetch('/api/match',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:state.id,setup,fixture})})
      const data=await response.json()
      if(!response.ok){setError(data.error??'Could not start the match.');return}
      onStart(data)
    } catch {setError('Could not confirm the start. Refresh to check the live match.')}
    finally {setBusy(false)}
  }
  return <dialog ref={dialog} aria-labelledby="match-title" onCancel={event=>{event.preventDefault();if(!busy)onClose()}} className="m-auto max-h-[92dvh] w-[94vw] max-w-md overflow-y-auto border border-[#394556] bg-[#111923] p-4 text-[#e9edf2] backdrop:bg-black/80">
    <div className="flex items-center justify-between">
      <h2 id="match-title" className="text-lg font-bold tracking-wide">{mode==='new'?'NEW MATCH':mode==='end'?'END MATCH?':'CLEAR ALL'}</h2>
      <button aria-label="Close" disabled={busy} onClick={onClose} className="grid size-11 place-items-center"><X size={18}/></button>
    </div>
    <p className="mb-4 text-sm text-[#aeb8c5]">{state.batting} {state.runs}/{state.wickets} · {overs(state.legalBalls)} overs · {state.matchOver?'Match ended':`Innings ${state.innings??1}`}</p>
    {mode==='new'?<form className="grid gap-3" onSubmit={e=>{e.preventDefault();if(!busy&&!pending)void start()}}>
      <p className="text-sm">Starting a new match saves the previous scorecard separately, clears both monitors and starts innings 1 at 0/0. Commit career records first if needed.</p>
      <fieldset disabled={busy} className="grid min-w-0 grid-cols-2 gap-3 text-xs font-bold text-[#aeb8c5]">
        <datalist id="squads">{teams.map(t=><option key={t.id} value={t.shortName}>{t.name}</option>)}</datalist>
        {fixture?<label className="col-span-2">BATTING FIRST<select className={field} value={setup.batting} onChange={e=>setSetup(opening(e.target.value,setup.batting))}><option>{fixture.home}</option><option>{fixture.away}</option></select></label>:(['batting','bowling'] as const).map(side=><label key={side} className="min-w-0">{side==='batting'?'BATTING FIRST':'BOWLING FIRST'}<input list="squads" required maxLength={16} className={field} value={setup[side]} onChange={e=>changeTeam(side,e.target.value)}/></label>)}
        {(['striker','nonStriker','bowler'] as const).map((key,i)=><div key={key+setup[key==='bowler'?'bowling':'batting']} className="min-w-0 max-sm:col-span-2"><PlayerSelect label={['STRIKER','NON-STRIKER','OPENING BOWLER'][i]} team={setup[key==='bowler'?'bowling':'batting']} value={setup[key]} exclude={(['striker','nonStriker','bowler'] as const).filter(k=>k!==key).map(k=>setup[k])} onChange={name=>setSetup({...setup,[key]:name})}/></div>)}
        <label className="max-sm:col-span-2">OVERS PER SIDE<input type="number" readOnly={!!fixture} required min={1} max={100} className={field} value={setup.maxOvers||''} onChange={e=>setSetup({...setup,maxOvers:Number(e.target.value)})}/></label>
      </fieldset>
      {error&&<p role="alert" className="text-sm text-[#ff7382]">{error}</p>}
      <button disabled={busy||pending} className={primary}>{busy?'STARTING…':pending?'SAVING…':'START MATCH'}</button>
    </form>:<div className="grid gap-3">
      <p className="text-sm">{mode==='end'?'This closes scoring for both innings. You cannot add deliveries or start another innings afterward.':'Remove graphics from Preview and Program without changing the score. To reset scoring too, start a new match.'}</p>
      {mode==='end'&&state.fixture&&!resultText(state)&&<p className="text-bug-gold">The chase is incomplete. Ending now records a no result.</p>}
      <button className={primary} disabled={pending} onClick={onConfirm}>{mode==='end'?'CONFIRM END MATCH':'CLEAR BOTH GRAPHICS'}</button>
      {mode==='clear'&&<button className="min-h-11 border border-[#394556] font-bold" onClick={()=>setMode('new')}>RESET SCORE & START NEW MATCH</button>}
    </div>}
    <button className="mt-2 min-h-11 w-full text-sm" disabled={busy} onClick={onClose}>CANCEL</button>
  </dialog>
}
