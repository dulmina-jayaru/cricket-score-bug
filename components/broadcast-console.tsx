'use client'

import { useRef, useState, useTransition } from 'react'
import { YoutubeControls } from './youtube-controls'
import { PlayerSelect } from './player-select'
import { MatchDialog, type MatchAction } from './match-dialog'
import useSWR from 'swr'
import { AlertTriangle, ArrowLeftRight, Circle, Cloud, CloudOff, Database, Download, Eye, EyeOff, History, MonitorUp, Radio, Redo2, RotateCcw, Trophy, Undo2, Users, Video, X } from 'lucide-react'
import { activeFigures, DISMISSALS, MAX_LEGAL_BALLS_PER_OVER, allowedOnFreeHit, analytics, currentInnings, currentSpellLegalBalls, demoMatch, endMatch, inningsStatus, overs, redoBall, resultText, scoreDelivery, scoreWicket, scorecard, startNextInnings, undoBall, wouldExceedOver, type BallKind, type DismissalKind, type GraphicCue, type MatchState, type NextInningsSetup, type Team, type WicketInfo } from '@/lib/cricket'
import { MatchSummary } from './match-summary'
import { GraphicOverlay, type PlayerIndex } from './program-graphics'
import { ScoreBug } from './score-bug'

import { analysisTypes, fullFrame, PortraitField } from './studio-data'

const graphics = [...analysisTypes,'MATCH INTRO','INNINGS SUMMARY','WINNER','FOUR','SIX','WICKET','FREE HIT','NO BALL','REVIEW','OUT','NOT OUT','FIFTY','CENTURY','PARTNERSHIP','TARGET','SCORECARD','BATTING CARD','BOWLING CARD','RECENT OVERS','INNINGS BREAK','TOSS','RESULT','PLAYER CARD']

const teamsFetcher=(url:string)=>fetch(url,{cache:'no-store'}).then(r=>r.json())

export function BroadcastConsole({ initial = demoMatch }: { initial?: MatchState }) {
  const [state,setState]=useState(initial); const [saved,setSaved]=useState(true); const [tab,setTab]=useState<'score'|'graphics'|'match'>('score'); const [isPending,startTransition]=useTransition(); const [wicketOpen,setWicketOpen]=useState(false)
  const [warning,setWarning]=useState<{title:string;message:string}|null>(null)
  const notify=(title:string,message:string)=>setWarning({title,message})
  const [inningsOpen,setInningsOpen]=useState(false)
  const [action,setAction]=useState<MatchAction|null>(null)
  const saves=useRef(Promise.resolve())
  const [toolsOpen,setToolsOpen]=useState(false)
  const [streamOpen,setStreamOpen]=useState(false)
  const [sending,setSending]=useState(false)
  const [directProgram,setDirectProgram]=useState(false)
  const [showPreview,setShowPreview]=useState(true)
  const [showProgram,setShowProgram]=useState(true)
  const [playerStatMode,setPlayerStatMode]=useState<'career'|'match'>('career')
  const {data:teams=[],mutate:refreshTeams}=useSWR<Team[]>('/api/teams',teamsFetcher)
  const {data:globalPlayers=[]}=useSWR<import('@/lib/cricket').Player[]>('/api/players',teamsFetcher)
  const {data:matchPerformances=[]}=useSWR<import('@/app/api/performances/route').MatchPerformance[]>(`/api/performances?matchId=${encodeURIComponent(state.id)}`,teamsFetcher)
  const teamPlayerIndex:PlayerIndex=Object.fromEntries(teams.flatMap(t=>t.players.map(p=>[p.name,{player:p,team:t}] as const)))
  const globalPlayerIndex:PlayerIndex=Object.fromEntries(globalPlayers.map(p=>[p.name,{player:p,team:teamPlayerIndex[p.name]?.team??{id:'global',name:p.country??'Global Database',shortName:p.country?.slice(0,3).toUpperCase()??'GLB',color:'#65c18c',players:[]}}]))
  const playerIndex:PlayerIndex={...teamPlayerIndex,...globalPlayerIndex}
  const homeTeam=teams.find(t=>t.shortName===state.home)
  const awayTeam=teams.find(t=>t.shortName===state.away)
  const card=scorecard(state)
  const spellBalls=currentSpellLegalBalls(state)
  const teamOf=(name:string)=>playerIndex[name]?.team.shortName
  const innings=currentInnings(state)
  const status=inningsStatus(state)

  // Every commit persists the live state and rewrites this match's individual
  // scorecard, so the match database always mirrors the delivery log.
  function commit(next:MatchState){
    setState(next); setSaved(false)
    const rows=scorecard(next)
    const byName=new Map<string,Record<string,unknown>>()
    for(const b of rows.batters) byName.set(b.name,{name:b.name,team:teamOf(b.name),batRuns:b.runs,batBalls:b.balls,fours:b.fours,sixes:b.sixes,out:b.out})
    for(const w of rows.bowlers){const prev=byName.get(w.name)??{name:w.name,team:teamOf(w.name)};byName.set(w.name,{...prev,bowlBalls:w.balls,bowlRuns:w.runs,bowlWickets:w.wickets})}
    const persist = async (url:string, options:RequestInit) => {
      const response=await fetch(url,options)
      if(!response.ok) throw new Error(response.status===409?'The live match changed. Refresh before scoring.':'Could not save all changes. Check your connection and retry.')
    }
    const save:Promise<void>=saves.current.then(async()=>{
      try{
        await persist('/api/match',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(next)})
        if (state.matchOver || (next.deliveries===state.deliveries && next.preview===null && next.program===null && (state.preview || state.program))) {
          if(saves.current===save)setSaved(true)
          return
        }
        await persist('/api/scorecard',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({matchId:next.id,innings:currentInnings(next),rows:[...byName.values()]})})
        await Promise.all([...byName.values()].map(async row=>{
          const player=globalPlayers.find(candidate=>candidate.name===row.name)??teams.flatMap(team=>team.players).find(candidate=>candidate.name===row.name)
          if(!player)return
          await persist('/api/performances',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({id:`${next.id}:${player.id}`,matchId:next.id,playerId:player.id,teamId:row.team,opponentId:row.team===next.home?next.away:next.home,playedAt:new Date().toISOString(),performance:row})})
        }))
        if(saves.current===save)setSaved(true)
      }catch(error){setSaved(false);notify('SAVE FAILED',error instanceof Error?error.message:'Please retry.')}
    })
    saves.current=save
    startTransition(async()=>{await save})
  }
  function ball(kind:BallKind,runs:number){
    if(state.matchOver){
      notify('MATCH OVER','This match has been ended. No further deliveries can be scored.')
      return
    }
    if(status.complete){
      if(status.targetReached) notify('TARGET REACHED',`${resultText(state)}. End the match from the MATCH tab.`)
      else if(innings===1) notify('INNINGS COMPLETE',`First innings is complete (${status.allOut?'all out':'overs finished'}). Start the second innings from the MATCH tab.`)
      else notify('INNINGS COMPLETE',`Second innings is complete (${status.allOut?'all out':'overs finished'}). End the match from the MATCH tab.`)
      return
    }
    if(wouldExceedOver(state,kind)){
      notify('OVER LIMIT',`${state.bowler} has already bowled ${MAX_LEGAL_BALLS_PER_OVER} legal deliveries this over. Change the bowler in the MATCH tab before scoring another legal ball. Wides and no-balls are still allowed.`)
      return
    }
    if(kind==='wicket'){setWicketOpen(true);return}
    commit(scoreDelivery(state,kind,runs))
  }
  function confirmWicket(info:WicketInfo){commit(scoreWicket(state,info));setWicketOpen(false)}
  function cue(type:string,detail?:string){
    const derived = type==='WINNER' ? (state.result ?? `${state.batting} ${state.runs}-${state.wickets}`)
      : type==='INNINGS SUMMARY' ? `${state.batting} ${state.runs}-${state.wickets} · ${overs(state.legalBalls)} overs`
      : type==='MATCH INTRO' ? `${state.home} v ${state.away}` : undefined
    const q:GraphicCue={type,title:type,detail:detail??derived??(type==='PLAYER CARD'?state.striker:undefined),playerStatMode:type.endsWith('PLAYER CARD')?playerStatMode:undefined,takeId:Date.now()}
    commit({...state,preview:q,program:directProgram?q:state.program})
  }
  function beginNextInnings(setup:NextInningsSetup){
    const chasing=state.bowling, need=state.runs+1
    commit(startNextInnings(state,setup))
    setInningsOpen(false)
    notify('SECOND INNINGS',`${chasing} need ${need} to win from ${state.maxOvers} overs. Innings 1 figures are stored separately.`)
  }
  function finishMatch(){
    commit(endMatch(state))
    notify('MATCH ENDED',`${resultText(state)??`${state.batting} ${state.runs}-${state.wickets}`}. Commit the scorecard to career records when ready.`)
  }
  async function commitCareer(){
    const res=await fetch('/api/records',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({matchId:state.id})})
    const body=await res.json()
    if(res.ok) notify('RECORDS UPDATED',`Career records updated for ${body.playersUpdated} player(s), aggregated across both innings.`)
    else notify('RECORDS NOT UPDATED',body.error)
    refreshTeams()
  }
  const figures=activeFigures(state)
  return <main className="min-h-screen bg-[#0b1018] text-[#e9edf2]">
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[#29313c] bg-[#111923] px-3 py-2">
      <div className="flex items-center gap-3"><div className="flex h-8 w-8 items-center justify-center bg-[#e9a928] text-[#111923]"><Radio size={18}/></div><div><b className="tracking-[.14em]">CRICKET CONTROL</b><p className="text-[10px] text-[#8995a5]">INTERNATIONAL BROADCAST SYSTEM</p></div></div>
      <button className="min-h-10 border border-[#394556] px-3 text-xs font-bold sm:hidden" aria-expanded={toolsOpen} onClick={()=>setToolsOpen(!toolsOpen)}>TOOLS</button>
      <div className={`flex min-w-0 flex-wrap items-center gap-1 text-xs sm:gap-2 max-sm:[&>*]:px-2 max-sm:[&>a]:gap-1 ${toolsOpen?'':state.matchOver?'max-sm:[&>*:nth-child(n+4)]:hidden':'max-sm:[&>*:nth-child(n+6)]:hidden'}`}><span className="border border-[#29313c] px-3 py-2 font-bold">{state.home} v {state.away} · {state.maxOvers} OV</span><span className={`px-3 py-2 font-bold ${state.matchOver?'bg-[#c64545] text-white':innings===2?'bg-[#e9a928] text-[#111923]':'border border-[#29313c]'}`}>{state.matchOver?'MATCH OVER':`INNINGS ${innings}`}</span><span className={`flex items-center gap-2 px-3 py-2 ${saved?'text-[#65c18c]':'text-[#e9a928]'}`}>{saved?<Cloud size={14}/>:<CloudOff size={14}/>} {isPending?'SYNCING':saved?'SAVED':'UNSAVED'}</span>{!state.matchOver&&<><IconButton label="Undo" onClick={()=>commit(undoBall(state))}><Undo2 size={16}/></IconButton><IconButton label="Redo" onClick={()=>commit(redoBall(state))}><Redo2 size={16}/></IconButton></>}<a href="/teams" className="flex items-center gap-2 bg-[#263142] px-3 py-2 font-bold"><Users size={15}/> TEAMS</a><a href="/players" className="flex items-center gap-2 bg-[#263142] px-3 py-2 font-bold"><Database size={15}/> PLAYERS</a><a href="/tournaments" className="flex items-center gap-2 bg-[#263142] px-3 py-2 font-bold"><Trophy size={15}/> TOURNAMENTS</a><a href="/history" className="flex items-center gap-2 bg-[#263142] px-3 py-2 font-bold"><History size={15}/> HISTORY</a><button aria-expanded={streamOpen} onClick={()=>{setShowProgram(true);setStreamOpen(true);requestAnimationFrame(()=>document.getElementById('program')?.scrollIntoView())}} className="flex items-center gap-2 bg-bug-gold px-3 py-2 font-bold text-bug-navy"><Radio size={15}/> {sending?'SENDING TO YOUTUBE':'STREAM'}</button><a href="/output" target="_blank" className="flex items-center gap-2 bg-[#263142] px-3 py-2 font-bold"><MonitorUp size={15}/> OUTPUT</a><button onClick={()=>setAction('clear')} className="flex items-center gap-2 bg-[#c64545] px-3 py-2 font-bold"><X size={15}/> CLEAR ALL</button><button onClick={()=>commit({...state,ar3dEnabled:state.ar3dEnabled===false})} aria-pressed={state.ar3dEnabled !== false} className={`flex items-center gap-2 px-3 py-2 font-bold ${state.ar3dEnabled !== false?'bg-[#65c18c] text-[#111923]':'border border-[#394556] text-[#8995a5]'}`}><span className={`h-2 w-2 rounded-full ${state.ar3dEnabled !== false?'bg-[#111923]':'bg-[#8995a5]'}`}/> AR 3D {state.ar3dEnabled !== false?'ON':'OFF'}</button></div>
    </header>

    <div className="grid min-h-[calc(100vh-56px)] grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] md:grid-cols-[minmax(0,1fr)_340px] lg:grid-cols-[minmax(0,1fr)_390px]">
      <section className="min-w-0 p-2 sm:p-4 md:pb-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border border-[#29313c] bg-[#111923] p-2">
          <span className="px-2 text-[9px] font-bold tracking-[.18em] text-[#8995a5]">MONITOR LAYOUT</span>
          <div className="flex gap-2"><button onClick={()=>setShowPreview(value=>!value)} aria-pressed={showPreview} className={`flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold ${showPreview?'bg-[#e9a928] text-[#111923]':'border border-[#394556] text-[#8995a5]'}`}>{showPreview?<Eye size={13}/>:<EyeOff size={13}/>} PREVIEW</button><button onClick={()=>setShowProgram(value=>!value)} aria-pressed={showProgram} className={`flex items-center gap-2 px-3 py-1.5 text-[10px] font-bold ${showProgram?'bg-[#d94f4f] text-white':'border border-[#394556] text-[#8995a5]'}`}>{showProgram?<Eye size={13}/>:<EyeOff size={13}/>} PROGRAM</button></div>
        </div>
        <div className={`${showPreview||showProgram?'mb-4 grid':'hidden'} gap-3 ${showPreview&&showProgram?'grid-cols-1 xl:grid-cols-2':'grid-cols-1'}`}>
          {showPreview?<Monitor title="PREVIEW" color="#e9a928" cue={state.preview}><ProgramVisual state={state} cue={state.preview} playerIndex={playerIndex} matchPerformances={matchPerformances} playerStatMode={playerStatMode} ar3dEnabled={state.ar3dEnabled !== false} homeTeam={homeTeam} awayTeam={awayTeam}/></Monitor>:null}
          <div hidden={!showProgram} id="program" className="min-w-0">
            <YoutubeControls open={streamOpen} setOpen={setStreamOpen} onSending={setSending}>
              <GraphicOverlay externalCamera state={state} cue={state.program} playerIndex={playerIndex} matchPerformances={matchPerformances} playerStatMode={playerStatMode} ar3dEnabled={state.ar3dEnabled !== false} homeTeam={homeTeam} awayTeam={awayTeam}/>
              {!fullFrame(state.program) && <ScoreBug state={state}/>}
            </YoutubeControls>
          </div>
        </div>
      </section>
      <section className="min-w-0 p-2 sm:p-4 md:pt-0 max-md:row-start-3">
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border border-[#29313c] bg-[#111923] p-3">
          <Player title="STRIKER" name={state.striker} stat={`${figures.striker.runs} (${figures.striker.balls})`} active/><button onClick={()=>commit({...state,striker:state.nonStriker,nonStriker:state.striker,strikerRuns:state.nonStrikerRuns,nonStrikerRuns:state.strikerRuns,strikerBalls:state.nonStrikerBalls,nonStrikerBalls:state.strikerBalls})} className="border border-[#394556] p-2" disabled={state.matchOver} aria-label="Swap batters"><RotateCcw size={16}/></button><Player title="BOWLER" name={state.bowler} stat={`${figures.bowler.wickets}-${figures.bowler.runs} · ${figures.bowler.overs}`}/>
        </div>
        <section className="border border-[#29313c] bg-[#111923]"><SectionTitle>DELIVERY LOG</SectionTitle><div className="flex min-h-20 flex-wrap items-center gap-2 p-3">{state.deliveries.slice(-18).map((d,i)=><div key={d.id} className="flex h-10 min-w-10 flex-col items-center justify-center border border-[#394556] bg-[#182231]"><b className={d.kind==='wicket'?'text-[#e34b62]':d.runs>=4?'text-[#e9a928]':''}>{d.label}</b><small className="text-[8px] text-[#8995a5]">{Math.floor((state.legalBalls-state.deliveries.length+i)/6)+1}</small></div>)}</div></section>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5"><Stat label="SCORE" value={`${state.runs}/${state.wickets}`}/><Stat label="OVERS" value={`${overs(state.legalBalls)}/${state.maxOvers}`}/><Stat label="RUN RATE" value={state.legalBalls?(state.runs/(state.legalBalls/6)).toFixed(2):'0.00'}/><Stat label="THIS OVER" value={`${spellBalls}/${MAX_LEGAL_BALLS_PER_OVER}`}/><Stat label={innings===2?'NEED':'INNINGS'} value={innings===2&&state.target!==undefined?`${Math.max(0,state.target-state.runs)}`:`${innings}`}/></div>
        <InningsBanner state={state} status={status} innings={innings}/>
        <MatchScorecard card={card} onCommit={commitCareer} innings={innings}/>
        <AnalyticsPanel state={state}/>
      </section>
      <aside className={`min-w-0 bg-[#0e151f] md:col-start-2 md:row-start-1 md:row-span-2 md:sticky md:top-0 md:max-h-dvh md:self-start md:overflow-y-auto ${state.matchOver?'max-md:row-start-1':''}`}>
        <nav className="grid grid-cols-3 border-b border-[#29313c]">{(['score','graphics','match'] as const).map(t=><button key={t} onClick={()=>setTab(t)} className={`h-12 text-xs font-bold uppercase tracking-wider ${tab===t?'border-b-2 border-[#e9a928] bg-[#182231] text-white':'text-[#8995a5]'}`}>{t}</button>)}</nav>
        {(tab==='match'||(tab==='score'&&state.matchOver))&&<div className="grid gap-3 border-b border-[#29313c] p-4">
          {state.matchOver&&<><MatchSummary state={state} homeTeam={homeTeam} awayTeam={awayTeam}/><button className="h-11 border border-bug-gold text-sm font-bold text-bug-gold" onClick={()=>cue('MATCH SUMMARY',state.result)}>{directProgram?'SHOW':'PREVIEW'} MATCH SUMMARY</button></>}
          {state.fixture?<a href="/tournaments" className="flex h-11 items-center justify-center bg-bug-gold font-bold text-bug-navy">TOURNAMENT STANDINGS</a>:<button onClick={()=>setAction('new')} className="h-11 bg-[#e9a928] font-bold text-[#111923]">NEW MATCH</button>}
        </div>}
        {tab==='score' && !state.matchOver ? <ScoreControls ball={ball} state={state} commit={commit} teams={teams} spellBalls={spellBalls}/> : null}
        {tab==='graphics' && <>
          <label className="flex cursor-pointer items-center justify-between border-b border-current/15 p-4">
            <span className="flex flex-col gap-1">
              <strong className="text-sm tracking-wide">DIRECT TO PROGRAM</strong>
              <span id="routing-hint" className="text-sm text-bug-cream/80">{directProgram?'Selections go on air immediately.':'Preview first, then press TAKE.'}</span>
            </span>
            <input type="checkbox" role="switch" aria-label="Direct to Program" aria-describedby="routing-hint" checked={directProgram} onChange={e=>setDirectProgram(e.target.checked)} className="peer sr-only"/>
            <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-current/30 after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-bug-cream after:transition-transform peer-checked:bg-bug-gold peer-checked:after:translate-x-5 peer-checked:after:bg-bug-navy peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4"/>
          </label>
          <GraphicsControls directProgram={directProgram} state={state} commit={commit} cue={cue} teams={teams} globalPlayers={globalPlayers} playerStatMode={playerStatMode} setPlayerStatMode={setPlayerStatMode}/>
        </>}
        {tab==='match' && !state.matchOver ? <MatchControls state={state} commit={commit} innings={innings} status={status} onStartInnings={()=>setInningsOpen(true)} onEndMatch={()=>setAction('end')}/> : null}
      </aside>
    </div>
    {action&&<MatchDialog action={action} state={state} teams={teams} pending={isPending} onClose={()=>setAction(null)} onConfirm={()=>{
      setAction(null)
      if(action==='end')finishMatch()
      else {commit({...state,preview:null,program:null});notify('GRAPHICS CLEARED','Preview and Program cleared. The score is unchanged.')}
    }} onStart={next=>{
      setState(next);setSaved(true);setAction(null);setTab('score');setToolsOpen(false);setWarning(null);setPlayerStatMode('career')
    }}/>}
    {wicketOpen ? <WicketDialog state={state} onClose={()=>setWicketOpen(false)} onConfirm={confirmWicket}/> : null}
    {inningsOpen ? <InningsDialog state={state} teams={teams} onClose={()=>setInningsOpen(false)} onConfirm={beginNextInnings}/> : null}
    {warning ? <WarningToast title={warning.title} message={warning.message} onDismiss={()=>setWarning(null)}/> : null}
  </main>
}

// Innings context strip: first-innings total once the sides have swapped, plus
// the live chase equation or the end-of-innings prompt.
function InningsBanner({state,status,innings}:{state:MatchState;status:ReturnType<typeof inningsStatus>;innings:number}){
  const a=analytics(state)
  const done=state.matchOver||status.complete
  return <section className={`mt-4 border-l-4 bg-[#111923] p-3 ${done?'border-[#d94f4f]':innings===2?'border-[#e9a928]':'border-[#4d5d71]'}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[9px] tracking-widest text-[#8995a5]">{state.matchOver?'MATCH ENDED':innings===2?'SECOND INNINGS — CHASE':'FIRST INNINGS'}</p>
        <b className="text-lg">{state.batting} {state.runs}-{state.wickets} <span className="text-sm font-normal text-[#8995a5]">({overs(state.legalBalls)})</span></b>
        {state.innings1?<p className="text-[11px] text-[#8995a5]">{state.innings1.batting} made {state.innings1.runs}-{state.innings1.wickets} ({overs(state.innings1.legalBalls)})</p>:null}
      </div>
      {innings===2&&state.target!==undefined&&!done?
        <p className="text-sm text-[#e9a928]">Need <b>{Math.max(0,state.target-state.runs)}</b> from <b>{status.ballsLeft}</b> balls · RRR <b>{a.requiredRate!==undefined?a.requiredRate.toFixed(2):'—'}</b></p>
        :null}
      {state.matchOver?<p className="bg-[#241d0e] px-3 py-1.5 text-sm font-bold text-[#f1ba4b]">{resultText(state)??'Scoring closed'}</p>
        :status.complete?<p className="text-sm font-bold text-[#ff7382]">{status.targetReached?resultText(state):status.allOut?'ALL OUT':'OVERS COMPLETE'}</p>
        :null}
    </div>
  </section>
}

// Opening pair and first bowler for the chase. The sides swap automatically.
function InningsDialog({state,teams,onClose,onConfirm}:{state:MatchState;teams:Team[];onClose:()=>void;onConfirm:(s:NextInningsSetup)=>void}){
  // The team that bowled the first innings now bats.
  const batting=teams.find(t=>t.shortName===state.bowling)
  const bowling=teams.find(t=>t.shortName===state.batting)
  const batNames=batting?.players.map(p=>p.name).filter(Boolean)??[]
  const bowlNames=bowling?.players.map(p=>p.name).filter(Boolean)??[]
  const [striker,setStriker]=useState(batNames[0]??'')
  const [nonStriker,setNonStriker]=useState(batNames[1]??'')
  const [bowler,setBowler]=useState(bowling?.players.find(p=>p.role==='bowler'||p.role==='all-rounder')?.name??bowlNames[0]??'')
  const valid=striker.trim()&&nonStriker.trim()&&bowler.trim()&&new Set([striker,nonStriker,bowler].map(n=>n.trim().toLowerCase())).size===3
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Start second innings">
    <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto border border-[#29313c] bg-[#111923]">
      <div className="flex items-center justify-between border-b border-[#29313c] bg-[#1a2230] px-4 py-3">
        <b className="tracking-[.14em] text-[#e9a928]">INNINGS BREAK</b>
        <button onClick={onClose} aria-label="Close" className="text-[#8995a5]"><X size={18}/></button>
      </div>
      <div className="p-4">
        <p className="border-l-4 border-[#e9a928] bg-[#182231] p-3 text-sm">
          {state.batting} finished on <b>{state.runs}-{state.wickets}</b> ({overs(state.legalBalls)}).<br/>
          <b className="text-[#e9a928]">{state.bowling} need {state.runs+1} to win</b> from {state.maxOvers} overs.
        </p>
        <div className="mt-4 grid gap-3">
          <PlayerSelect label="OPENING STRIKER" team={state.bowling} value={striker} onChange={setStriker} exclude={[nonStriker,bowler]}/>
          <PlayerSelect label="OPENING NON-STRIKER" team={state.bowling} value={nonStriker} onChange={setNonStriker} exclude={[striker,bowler]}/>
          <PlayerSelect label="OPENING BOWLER" team={state.batting} value={bowler} onChange={setBowler} exclude={[striker,nonStriker]}/>
        </div>
        {striker&&striker===nonStriker?<p className="mt-2 text-[11px] text-[#ff7382]">Openers must be two different players.</p>:null}
        {batNames.length===0?<p className="mt-2 text-[11px] text-[#e9a928]">No saved squad for {state.bowling} — names can be typed in manually.</p>:null}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-[#29313c] p-4">
        <button onClick={onClose} className="h-11 border border-[#394556] font-bold">CANCEL</button>
        <button disabled={!valid} onClick={()=>onConfirm({striker,nonStriker,bowler})} className={`h-11 font-bold ${valid?'bg-[#e9a928] text-[#111923]':'cursor-not-allowed bg-[#3a3625] text-[#7d7660]'}`}>START INNINGS</button>
      </div>
    </div>
  </div>
}

// Click anywhere on the notification to dismiss it.
function WarningToast({message,title='NOTICE',onDismiss}:{message:string;title?:string;onDismiss:()=>void}){
  return <div role="alert" className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
  <button onClick={onDismiss} className="flex max-w-xl items-start gap-3 border-l-4 border-[#e9a928] bg-[#241d0e] p-4 text-left shadow-xl">
  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#e9a928]"/>
  <span><b className="block text-sm text-[#f1ba4b]">{title}</b><span className="text-xs text-[#d9cfb8]">{message}</span><span className="mt-1 block text-[10px] tracking-widest text-[#8995a5]">CLICK TO DISMISS</span></span>
    </button>
  </div>
}

// Per-match individual figures. These are the numbers stored in the match
// database, kept separate from each player's all-time career record.
function MatchScorecard({card,onCommit,innings}:{card:ReturnType<typeof scorecard>;onCommit:()=>void;innings:number}){
  return <section className="mt-4 border border-[#29313c] bg-[#111923]">
    <div className="flex items-center justify-between border-b border-[#29313c] pr-3">
      <SectionTitle>INNINGS {innings} — INDIVIDUAL SCORECARD</SectionTitle>
      <button onClick={onCommit} className="flex items-center gap-2 bg-[#263142] px-3 py-1.5 text-[10px] font-bold tracking-wider"><Download size={13}/> COMMIT TO CAREER</button>
    </div>
    <div className="grid gap-4 p-3 md:grid-cols-2">
      <div>
        <p className="mb-2 text-[9px] tracking-widest text-[#8995a5]">BATTING</p>
        <table className="w-full text-xs">
          <thead><tr className="text-[#6f7c8c]"><th className="text-left font-normal">BATTER</th><th className="text-right font-normal">R</th><th className="text-right font-normal">B</th><th className="text-right font-normal">4s</th><th className="text-right font-normal">6s</th><th className="text-right font-normal">SR</th></tr></thead>
          <tbody>{card.batters.map(b=><tr key={b.name} className="border-t border-[#222b36]">
            <td className="py-1 pr-2 truncate">{b.name}{b.batting&&b.onStrike?<span className="text-[#e9a928]"> *</span>:null}{b.out?<span className="ml-1 text-[9px] text-[#6f7c8c]">{b.out}</span>:null}</td>
            <td className="text-right font-bold">{b.runs}</td><td className="text-right">{b.balls}</td><td className="text-right">{b.fours}</td><td className="text-right">{b.sixes}</td>
            <td className="text-right text-[#e9a928]">{b.strikeRate.toFixed(1)}</td></tr>)}</tbody>
        </table>
      </div>
      <div>
        <p className="mb-2 text-[9px] tracking-widest text-[#8995a5]">BOWLING</p>
        <table className="w-full text-xs">
          <thead><tr className="text-[#6f7c8c]"><th className="text-left font-normal">BOWLER</th><th className="text-right font-normal">O</th><th className="text-right font-normal">R</th><th className="text-right font-normal">W</th><th className="text-right font-normal">M</th><th className="text-right font-normal">ECON</th></tr></thead>
          <tbody>{card.bowlers.map(b=><tr key={b.name} className="border-t border-[#222b36]">
            <td className="py-1 pr-2 truncate">{b.name}{b.bowling?<span className="text-[#e9a928]"> *</span>:null}</td>
            <td className="text-right">{b.overs}</td><td className="text-right">{b.runs}</td><td className="text-right font-bold">{b.wickets}</td><td className="text-right">{b.maidens}</td>
            <td className="text-right text-[#e9a928]">{b.economy.toFixed(2)}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>
}

function WicketDialog({state,onClose,onConfirm}:{state:MatchState;onClose:()=>void;onConfirm:(i:WicketInfo)=>void}){
  const [dismissal,setDismissal]=useState<DismissalKind>('bowled')
  const [batterOut,setBatterOut]=useState<'striker'|'nonStriker'>('striker')
  const [runsCompleted,setRunsCompleted]=useState(0)
  const [crossed,setCrossed]=useState(false)
  const [fielder,setFielder]=useState('')
  const [newBatter,setNewBatter]=useState('')
  const meta=DISMISSALS.find(d=>d.kind===dismissal)!
  const blocked=state.freeHit&&!allowedOnFreeHit(dismissal)
  const outName=meta.runOut?(batterOut==='striker'?state.striker:state.nonStriker):state.striker
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Record dismissal">
    <div className="w-full max-w-md border border-[#29313c] bg-[#111923]">
      <div className="flex items-center justify-between border-b border-[#29313c] bg-[#1a2230] px-4 py-3">
        <b className="tracking-[.14em] text-[#ff7382]">RECORD DISMISSAL</b>
        <button onClick={onClose} aria-label="Cancel" className="text-[#8995a5]"><X size={18}/></button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-4">
        {state.freeHit ? <p className="mb-3 border border-[#e9a928] bg-[#30291a] px-3 py-2 text-[11px] text-[#f1ba4b]">FREE HIT ACTIVE — only run out, obstruction and retired dismissals count.</p> : null}
        <SectionLabel>DISMISSAL TYPE</SectionLabel>
        <div className="mb-4 grid grid-cols-2 gap-2">
          {DISMISSALS.map(d=>{const dis=state.freeHit&&!allowedOnFreeHit(d.kind);return <button key={d.kind} disabled={dis} onClick={()=>setDismissal(d.kind)} className={`min-h-10 border px-2 text-xs font-bold ${dismissal===d.kind?'border-[#e9a928] bg-[#30291a] text-[#f1ba4b]':'border-[#394556] bg-[#182231]'} ${dis?'cursor-not-allowed opacity-30':''}`}>{d.label}</button>})}
        </div>
        {meta.runOut ? <><label className="mb-4 grid gap-1 text-xs font-bold text-[#aeb8c5]">BATTER OUT<select className="h-11 w-full border border-[#394556] bg-[#182231] px-2 text-base text-[#e9edf2]" value={batterOut} onChange={e=>setBatterOut(e.target.value==='striker'?'striker':'nonStriker')}><option value="striker">{state.striker} · Striker</option><option value="nonStriker">{state.nonStriker} · Non-striker</option></select></label>
        <div className="mb-4 grid grid-cols-2 gap-3"><label className="text-[10px] font-bold text-[#8995a5]">RUNS COMPLETED<input type="number" min={0} value={runsCompleted} onChange={e=>setRunsCompleted(Math.max(0,Number(e.target.value)))} className="mt-1 h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white"/></label><label className="flex items-end gap-2 pb-2 text-xs"><input type="checkbox" checked={crossed} onChange={e=>setCrossed(e.target.checked)}/> Batters crossed</label></div></> : null}
        <div className="grid gap-3">
          {meta.fielder&&<PlayerSelect optional label={meta.kind==='stumped'?'FIELDER / KEEPER':'FIELDER'} team={state.bowling} value={fielder} onChange={setFielder} exclude={[state.striker,state.nonStriker,newBatter]}/>}
          <PlayerSelect label="NEW BATTER" team={state.batting} value={newBatter} onChange={setNewBatter} exclude={[state.striker,state.nonStriker,state.bowler,meta.fielder?fielder:'',...state.deliveries.map(d=>d.batterOut??'')]}/>
        </div>
        <p className="mt-3 text-[11px] text-[#8995a5]">Out: <b className="text-[#e9edf2]">{outName}</b>{meta.bowler?<> · Wicket credited to <b className="text-[#e9edf2]">{state.bowler}</b></>:<> · No bowler credit</>}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-[#29313c] p-4">
        <button onClick={onClose} className="h-11 border border-[#394556] font-bold">CANCEL</button>
        <button disabled={blocked||!newBatter.trim()} onClick={()=>onConfirm({dismissal,batterOut:meta.runOut?batterOut:'striker',runsCompleted:meta.runOut?runsCompleted:0,crossed:meta.runOut&&crossed,fielder:meta.fielder?fielder.trim()||undefined:undefined,newBatter:newBatter.trim()})} className={`h-11 font-bold ${blocked||!newBatter.trim()?'cursor-not-allowed bg-[#3a2530] text-[#7d5560]':'bg-[#d94f4f] text-white'}`}>CONFIRM WICKET</button>
      </div>
    </div>
  </div>
}
function SectionLabel({children}:{children:React.ReactNode}){return <p className="mb-2 text-[10px] font-bold tracking-[.18em] text-[#8995a5]">{children}</p>}

function AnalyticsPanel({state}:{state:MatchState}){
  const a=analytics(state)
  const maxOver=Math.max(6,...a.perOver.map(o=>o.runs))
  const recent=a.perOver.slice(-8)
  return <section className="mt-4 border border-[#29313c] bg-[#111923]">
    <SectionTitle>MATCH ANALYTICS</SectionTitle>
    <div className="grid grid-cols-4 gap-px bg-[#29313c]">
      <Mini label="PARTNERSHIP" value={`${a.partnershipRuns} (${a.partnershipBalls})`}/>
      <Mini label="EXTRAS" value={String(a.extras.total)} sub={`wd ${a.extras.wides} nb ${a.extras.noballs} b ${a.extras.byes} lb ${a.extras.legbyes}`}/>
      <Mini label="PROJECTED" value={String(a.projected)}/>
      <Mini label={state.target?'REQ RATE':'BALLS LEFT'} value={state.target&&a.requiredRate!==undefined?a.requiredRate.toFixed(2):String(a.ballsLeft)} sub={state.target?`need ${a.runsNeeded} off ${a.ballsLeft}`:undefined}/>
    </div>
    <div className="p-3">
      <p className="mb-2 text-[10px] font-bold tracking-[.18em] text-[#8995a5]">MANHATTAN · RUNS PER OVER</p>
      <div className="flex h-24 items-end gap-1">
        {recent.length?recent.map(o=><div key={o.over} className="flex flex-1 flex-col items-center justify-end gap-1">
          <div className="flex w-full items-end justify-center" style={{height:`${(o.runs/maxOver)*100}%`}}><div className={`w-full ${o.wickets?'bg-[#d94f4f]':'bg-[#e9a928]'}`} style={{minHeight:2,height:'100%'}} title={`Over ${o.over}: ${o.runs} runs`}/></div>
          <small className="text-[9px] text-[#8995a5]">{o.over}</small>
        </div>):<p className="text-xs text-[#8995a5]">No overs logged yet.</p>}
      </div>
      {a.fallOfWickets.length?<p className="mt-3 text-[10px] text-[#8995a5]">FoW: {a.fallOfWickets.map(f=>`${f.score}-${f.wicket} (${f.batter}, ${f.over})`).join('  ·  ')}</p>:null}
    </div>
  </section>
}
function Mini({label,value,sub}:{label:string;value:string;sub?:string}){return <div className="bg-[#111923] p-3"><small className="text-[9px] tracking-widest text-[#8995a5]">{label}</small><div className="mt-1 text-xl font-bold">{value}</div>{sub?<small className="text-[9px] text-[#6f7c8c]">{sub}</small>:null}</div>}

function ProgramVisual({state,cue,playerIndex,matchPerformances,playerStatMode,ar3dEnabled,homeTeam,awayTeam}:{state:MatchState;cue:GraphicCue;playerIndex:PlayerIndex;matchPerformances:import('@/app/api/performances/route').MatchPerformance[];playerStatMode:'career'|'match';ar3dEnabled:boolean;homeTeam?:Team;awayTeam?:Team}){
  return <div className="relative flex h-full items-end overflow-hidden bg-[#1b2532] pb-2">
  <div className="absolute inset-0 grid grid-cols-8 opacity-15">{Array.from({length:8}).map((_,i)=><div key={i} className="border-r border-white"/>)}</div>
  <GraphicOverlay externalCamera state={state} cue={cue} playerIndex={playerIndex} matchPerformances={matchPerformances} playerStatMode={playerStatMode} ar3dEnabled={ar3dEnabled} homeTeam={homeTeam} awayTeam={awayTeam}/>
  {!fullFrame(cue) && <ScoreBug state={state}/>}
  </div>
  }
function Monitor({title,color,children}:{title:string;color:string;cue:GraphicCue;children:React.ReactNode}){return <section className="border border-[#29313c] bg-[#111923]"><div className="flex h-8 items-center justify-between border-b border-[#29313c] px-3 text-[10px] font-bold tracking-[.18em]"><span className="flex items-center gap-2"><Circle size={8} fill={color} color={color}/>{title}</span><span className="flex items-center gap-2 text-[#8995a5]">16:9 <Video size={13}/></span></div><div className="aspect-video [container-type:inline-size]">{children}</div></section>}
function ScoreControls({ball,state,commit,teams,spellBalls}:{ball:(k:BallKind,r:number)=>void;state:MatchState;commit:(s:MatchState)=>void;teams:Team[];spellBalls:number}){
  const overDone=spellBalls>=MAX_LEGAL_BALLS_PER_OVER&&!inningsStatus(state).complete
  return <div className="p-4">
  {overDone?<div className="mb-3 border-l-4 border-[#e9a928] bg-[#241d0e] p-3">
    <p className="text-[11px] font-bold text-[#f1ba4b]">OVER COMPLETE — {state.bowler} has bowled {spellBalls}/{MAX_LEGAL_BALLS_PER_OVER}</p>
    <div className="mt-2 flex gap-2">
      <PlayerSelect label="NEXT BOWLER" team={state.bowling} value="" exclude={[state.bowler,state.striker,state.nonStriker]} onChange={bowler=>commit({...state,bowler,bowlerRuns:0,bowlerWickets:0,bowlerBalls:0})}/>
    </div>
  </div>:null}
  <SectionTitle>RUNS</SectionTitle><div className="grid grid-cols-4 gap-2 py-3">{[0,1,2,3,4,5,6].map(n=><button key={n} onClick={()=>ball('run',n)} className={`h-14 border font-bold ${n===4||n===6?'border-[#e9a928] bg-[#30291a] text-[#f1ba4b]':'border-[#394556] bg-[#182231]'}`}>{n===0?'DOT':n}</button>)}<button onClick={()=>ball('wicket',0)} className="h-14 border border-[#d94f4f] bg-[#381d24] font-bold text-[#ff7382]">WKT</button></div><SectionTitle>EXTRAS</SectionTitle><div className="grid grid-cols-4 gap-2 py-3">{[['WD','wide'],['NB','no-ball'],['B','bye'],['LB','leg-bye']].map(([l,k])=><button key={l} onClick={()=>ball(k as BallKind, k==='wide'||k==='no-ball'?0:1)} className="h-11 border border-[#394556] bg-[#182231] font-bold">{l}</button>)}</div><div className="grid grid-cols-2 gap-2"><button onClick={()=>commit({...state,freeHit:!state.freeHit})} className={`h-11 border font-bold ${state.freeHit?'border-[#e9a928] bg-[#e9a928] text-[#111923]':'border-[#394556]'}`}>FREE HIT</button><button className="h-11 border border-[#394556] font-bold">EDIT LAST BALL</button></div><div className="mt-4 border border-[#29313c] p-3"><label className="flex items-center justify-between text-xs"><span>AUTO TAKE EVENTS</span><input type="checkbox" checked={state.autoTake} onChange={e=>commit({...state,autoTake:e.target.checked})}/></label></div></div>}
function GraphicsControls({directProgram,state,commit,cue,teams,globalPlayers,playerStatMode,setPlayerStatMode}:{directProgram:boolean;state:MatchState;commit:(s:MatchState)=>void;cue:(s:string,detail?:string)=>void;teams:Team[];globalPlayers:import('@/lib/cricket').Player[];playerStatMode:'career'|'match';setPlayerStatMode:(mode:'career'|'match')=>void}){
  const squadNames=teams.filter(t=>t.shortName===state.batting||t.shortName===state.bowling).flatMap(t=>t.players.map(p=>p.name))
  const participants = [...state.deliveries,...(state.innings1?.deliveries??[])].flatMap(d=>[d.batter,d.bowler,d.batterOut??''])
  const roster=[...new Set([...participants,...squadNames,...globalPlayers.map(player=>player.name),state.striker,state.nonStriker,state.bowler])]
  const [pick,setPick]=useState(state.striker)
  return <div className="p-4">
  <SectionTitle>PLAYER CARD</SectionTitle>
  <div className="mt-3 grid grid-cols-2 gap-2"><button onClick={()=>setPlayerStatMode('career')} aria-pressed={playerStatMode==='career'} className={`h-10 text-[10px] font-bold ${playerStatMode==='career'?'bg-[#65c18c] text-[#111923]':'border border-[#394556] text-[#8995a5]'}`}>CAREER DATABASE</button><button onClick={()=>setPlayerStatMode('match')} aria-pressed={playerStatMode==='match'} className={`h-10 text-[10px] font-bold ${playerStatMode==='match'?'bg-[#e9a928] text-[#111923]':'border border-[#394556] text-[#8995a5]'}`}>CURRENT MATCH</button></div>
  <p className="mt-2 text-[9px] leading-relaxed text-[#8995a5]">The selected mode is preserved when the player card is taken from Preview to Program.</p>
  <div className="flex gap-2 py-3">
      <select aria-label="Player for graphic" value={pick} onChange={e=>setPick(e.target.value)} className="h-11 min-w-0 flex-1 border border-[#394556] bg-[#182231] px-2 text-sm text-white">{[...new Set(roster)].filter(Boolean).map(n=><option key={n} value={n}>{n}</option>)}</select>
      <button onClick={()=>cue('PLAYER CARD',pick)} className="h-11 shrink-0 bg-[#8fb7e6] px-4 text-xs font-bold text-[#111923]">SHOW CARD</button>
    </div>
    <PortraitField key={pick} name={pick} state={state} commit={commit}/>
    <div className="grid grid-cols-2 gap-2 py-3">{['BATTER','BOWLER'].map(role=><button key={role} onClick={()=>cue(`${role} PLAYER CARD`,pick)} className="min-h-11 border border-[#8fb7e6] bg-[#182231] text-xs font-bold">{role} · {playerStatMode.toUpperCase()}</button>)}</div>
    <div className="grid grid-cols-3 gap-2 pb-3">
      <button onClick={()=>cue('BATTER PLAYER CARD',state.striker)} className="min-h-10 border border-[#394556] bg-[#182231] text-[10px] font-bold">STRIKER</button>
      <button onClick={()=>cue('BATTER PLAYER CARD',state.nonStriker)} className="min-h-10 border border-[#394556] bg-[#182231] text-[10px] font-bold">NON-STRIKER</button>
      <button onClick={()=>cue('BOWLER PLAYER CARD',state.bowler)} className="min-h-10 border border-[#394556] bg-[#182231] text-[10px] font-bold">BOWLER</button>
    </div>
    <SectionTitle>GRAPHICS LIBRARY</SectionTitle>
    <div className="grid grid-cols-2 gap-2 py-3">{graphics.filter(g=>g!=='PLAYER CARD').map(g=><button key={g} onClick={()=>cue(g)} className="min-h-11 border border-[#394556] bg-[#182231] px-2 text-xs font-bold">{g}</button>)}</div>
    <div className="sticky bottom-0 grid grid-cols-3 gap-2 bg-[#0e151f] pt-3"><button onClick={()=>commit({...state,preview:null})} className="h-12 border border-[#394556] font-bold">CLEAR PVW</button>{directProgram?<span className="grid h-12 place-items-center border border-bug-gold text-sm font-bold text-bug-gold">DIRECT ON</span>:<button onClick={()=>commit({...state,program:state.preview})} className="h-12 bg-[#d94f4f] font-bold">TAKE</button>}<button onClick={()=>commit({...state,program:null})} className="h-12 border border-[#d94f4f] text-[#ff7382] font-bold">CLEAR PGM</button></div>
  </div>
}
function MatchControls({state,commit,innings,status,onStartInnings,onEndMatch}:{state:MatchState;commit:(s:MatchState)=>void;innings:number;status:ReturnType<typeof inningsStatus>;onStartInnings:()=>void;onEndMatch:()=>void}){
  const {data:teams=[]}=useSWR<Team[]>('/api/teams',teamsFetcher)
  function loadSquad(field:'batting'|'bowling',team?:Team){
    if(!team)return
    const names=team.players.map(p=>p.name).filter(Boolean)
    if(field==='batting'){
      commit({...state,batting:team.shortName,striker:names[0]??state.striker,nonStriker:names[1]??state.nonStriker,
        strikerRuns:0,strikerBalls:0,nonStrikerRuns:0,nonStrikerBalls:0})
    }else{
      const firstBowler=team.players.find(p=>p.role==='bowler'||p.role==='all-rounder')?.name
      commit({...state,bowling:team.shortName,bowler:firstBowler??names[0]??state.bowler,bowlerRuns:0,bowlerWickets:0,bowlerBalls:0})
    }
  }
  return <div className="p-4">
    <SectionTitle>LOAD SQUADS</SectionTitle>
    {teams.length===0?<p className="py-3 text-xs text-[#8995a5]">No saved teams. <a href="/teams" className="text-[#e9a928] underline">Create teams</a> to load squads and batting orders.</p>:
    <div className="grid grid-cols-2 gap-2 py-3">
      <label className="text-[10px] font-bold text-[#8995a5]">BATTING SQUAD<select onChange={e=>loadSquad('batting',teams.find(t=>t.id===e.target.value))} className="mt-1 h-10 w-full border border-[#394556] bg-[#182231] px-2 text-sm text-white"><option value="">Select team…</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      <label className="text-[10px] font-bold text-[#8995a5]">BOWLING SQUAD<select onChange={e=>loadSquad('bowling',teams.find(t=>t.id===e.target.value))} className="mt-1 h-10 w-full border border-[#394556] bg-[#182231] px-2 text-sm text-white"><option value="">Select team…</option>{teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    </div>}
    <a href="/teams" className="mb-2 flex items-center justify-center gap-2 border border-[#394556] py-2 text-xs font-bold"><Users size={13}/> MANAGE TEAMS</a>
    <SectionTitle>MATCH CONFIGURATION</SectionTitle>
    {([['Batting team','batting'],['Bowling team','bowling'],['Striker','striker'],['Non-striker','nonStriker'],['Bowler','bowler']] as const).map(([l,k])=>{
      if(k==='striker'||k==='nonStriker'||k==='bowler')return <div key={k} className="mt-3"><PlayerSelect label={l.toUpperCase()} value={state[k]} team={k==='bowler'?state.bowling:state.batting} exclude={(['striker','nonStriker','bowler'] as const).filter(role=>role!==k).map(role=>state[role])} onChange={name=>commit({...state,[k]:name})}/></div>
      return <label key={k} className="mt-3 block text-[10px] font-bold text-[#8995a5]">{l.toUpperCase()}
        <input value={state[k]} onChange={e=>commit({...state,[k]:e.target.value})} className="mt-1 h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white"/>
      </label>
    })}
    <label className="mt-3 block text-[10px] font-bold text-[#8995a5]">MAX OVERS<input type="number" value={state.maxOvers} onChange={e=>commit({...state,maxOvers:Number(e.target.value)})} className="mt-1 h-10 w-full border border-[#394556] bg-[#182231] px-3 text-sm text-white"/></label>
    <SectionTitle>INNINGS</SectionTitle>
    <div className="mt-3 grid gap-2">
      {innings===1?
        <>
          <p className="text-[11px] text-[#8995a5]">{status.complete?`First innings complete (${status.allOut?'all out':'overs finished'}). Swap the sides to begin the chase.`:`Innings 1 in progress — ${overs(state.legalBalls)}/${state.maxOvers} overs, ${status.wicketsLeft} wickets left. You can close it early.`}</p>
          <button onClick={onStartInnings} disabled={state.matchOver} className={`flex h-11 items-center justify-center gap-2 font-bold ${state.matchOver?'cursor-not-allowed bg-[#3a3625] text-[#7d7660]':'bg-[#e9a928] text-[#111923]'}`}><ArrowLeftRight size={15}/> START SECOND INNINGS</button>
        </>
        :<p className="text-[11px] text-[#8995a5]">{state.matchOver?`Match ended — ${state.result}`:`Chasing ${state.target} · ${state.batting} need ${Math.max(0,(state.target??0)-state.runs)} from ${status.ballsLeft} balls.`}</p>}
      <button onClick={onEndMatch} disabled={state.matchOver} className={`h-11 border font-bold ${state.matchOver?'cursor-not-allowed border-[#3a3625] text-[#7d7660]':'border-[#d94f4f] text-[#ff7382]'}`}>{state.matchOver?'MATCH ENDED':'END MATCH'}</button>
    </div>
  </div>
}
function SectionTitle({children}:{children:React.ReactNode}){return <h2 className="border-b border-[#29313c] px-3 py-2 text-[10px] font-bold tracking-[.18em] text-[#8995a5]">{children}</h2>}
function Player({title,name,stat,active}:{title:string;name:string;stat:string;active?:boolean}){return <div className={`border-l-2 ${active?'border-[#e9a928]':'border-[#4d5d71]'} bg-[#182231] px-3 py-2`}><small className="text-[9px] text-[#8995a5]">{title}</small><div className="flex justify-between"><b>{name}</b><b className="text-[#e9a928]">{stat}</b></div></div>}
function Stat({label,value}:{label:string;value:string}){return <div className="border border-[#29313c] bg-[#111923] p-3"><small className="text-[9px] tracking-widest text-[#8995a5]">{label}</small><div className="mt-1 text-2xl font-bold">{value}</div></div>}
function IconButton({label,onClick,children}:{label:string;onClick?:()=>void;children:React.ReactNode}){return <button onClick={onClick} aria-label={label} className="border border-[#29313c] p-2 text-[#aeb8c5]">{children}</button>}
