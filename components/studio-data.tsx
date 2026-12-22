'use client'

import { useState } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChartContainer } from './ui/chart'
import { Studio } from './broadcast-scenes'
import type { PlayerIndex } from './program-graphics'
import { analytics, inningsStatus, overs, scorecard, type Delivery, type GraphicCue, type MatchState } from '@/lib/cricket'

export const analysisTypes = ['SCORE COMPARISON','RUN RATE','PROJECTED SCORE']
const frames = new Set([...analysisTypes,'MATCH SUMMARY','MATCH INTRO','INNINGS SUMMARY','WINNER','BATTER PLAYER CARD','BOWLER PLAYER CARD'])
export const fullFrame = (cue: GraphicCue) => !!cue && frames.has(cue.type)

function photo(value?: string) {
  if (!value || value.length > 2048) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

export function PortraitField({name,state,commit}:{name:string;state:MatchState;commit:(s:MatchState)=>void}) {
  const saved = photo(state.portraits?.[name])
  const [url,setUrl] = useState(saved)
  return <form className="flex items-center gap-2" onSubmit={e=>{
    e.preventDefault()
    if(url && !photo(url)) return
    commit({...state,portraits:{...state.portraits,[name]:photo(url)}})
  }}>
    <input aria-label={`Photo URL for ${name}`} type="url" pattern="https://.*" maxLength={2048} placeholder="Player photo · https://…" value={url} onChange={e=>setUrl(e.target.value)} className="h-11 min-w-0 flex-1 border border-[#394556] bg-[#182231] px-2 text-sm"/>
    <button disabled={saved===url} className="h-11 px-2 text-xs font-bold text-bug-gold disabled:opacity-60">{saved && !url?'REMOVE':saved===url && url?'SAVED':'SAVE PHOTO'}</button>
  </form>
}

function Portrait({name,url}:{name:string;url:string}) {
  const [failed,setFailed]=useState(false)
  return <div className="identity grid size-[17cqw] shrink-0 place-items-center overflow-hidden rounded-full border-[.35cqw] border-bug-gold bg-bug-navy-2 text-[6cqw] font-bold">
    {url && !failed ? <img alt={name} referrerPolicy="no-referrer" className="size-full object-cover object-top" src={url} onError={()=>setFailed(true)}/> : name.split(/\s+/).map(n=>n[0]).slice(0,2).join('').toUpperCase()}
  </div>
}

type Props = {state:MatchState;cue:NonNullable<GraphicCue>;entry?:PlayerIndex[string]}
type Stat = [string,string|number]
function Figures({rows}:{rows:Stat[]}) {
  return <div className={rows.length > 4 ? 'grid grid-cols-3 gap-y-[1.4cqw]' : 'flex divide-x divide-white/20'}>{rows.map(([label,value])=><div key={label} className="figures flex min-w-0 flex-1 flex-col items-center px-[.4cqw]">
    <b className="text-[3.6cqw] leading-tight text-bug-gold">{value}</b><span className="text-[1.45cqw] font-bold tracking-wider uppercase">{label}</span>
  </div>)}</div>
}

function Individual({state:s,cue,entry}:Props) {
  const name=cue.detail ?? ''
  const batting=cue.type.startsWith('BATTER')
  const career=cue.playerStatMode==='career'
  const stats=entry?.player.stats
  const card=scorecard(s)
  const previous=s.innings1?.deliveries ? scorecard({...s,deliveries:s.innings1.deliveries,striker:'',nonStriker:'',bowler:''}) : null
  const bat=[...card.batters,...previous?.batters??[]].find(b=>b.name===name)
  const bowl=[...card.bowlers,...previous?.bowlers??[]].find(b=>b.name===name)
  const rows:Stat[]=career ? !stats ? [] : batting ? [['Runs',stats.batRuns],['Avg',stats.batAvg],['SR',stats.batSR],['High',stats.highScore],['100s',stats.hundreds],['50s',stats.fifties]] : [['Wkts',stats.wickets],['Avg',stats.bowlAvg],['Econ',stats.economy],['Best',stats.bestBowling],['5W',stats.fiveWickets]]
    : batting ? bat ? [['Runs',bat.runs],['Balls',bat.balls],['4s',bat.fours],['6s',bat.sixes],['SR',bat.strikeRate.toFixed(2)]] : []
    : bowl ? [['Overs',bowl.overs],['M',bowl.maidens],['Runs',bowl.runs],['Wkts',bowl.wickets],['Econ',bowl.economy.toFixed(2)]] : []
  const image=entry?.player.imageUrl
  const url=photo(s.portraits?.[name]) || (image && /^\/players\/[a-z-]+\.webp$/.test(image) ? image : photo(image))
  const style=batting?entry?.player.battingStyle:entry?.player.bowlingStyle
  const footer=career ? `${stats ? `${stats.matches} matches · ` : ''}${style && style!=='None'?style:batting?'Batting':'Bowling'}` : batting && bat?.out ? bat.out : `${s.home} v ${s.away} · Match figures`
  return <Studio title={`${batting?'Batting':'Bowling'} · ${career?'Career':'Match'}`} detail={entry?.team.name ?? `${s.home} v ${s.away}`} footer={footer}>
    <div className="flex items-center gap-[2cqw] p-[3cqw]">
      <Portrait key={url} name={name} url={url}/>
      <div className="min-w-0 flex-1"><h2 className="identity mb-[2cqw] border-b border-white/20 pb-[1cqw] font-condensed text-[4cqw] leading-tight font-bold uppercase">{name}</h2>
      {rows.length?<Figures rows={rows}/>:<p className="figures text-[2cqw]">{career?'Career figures unavailable':`No ${batting?'batting':'bowling'} figures recorded`}</p>}</div>
    </div>
  </Studio>
}

// Partial historical logs start at the known opening balance, never an invented zero.
function progression(innings:{runs:number;legalBalls:number;deliveries?:Delivery[]},rate:boolean) {
  const log=innings.deliveries??[]
  let balls=innings.legalBalls-log.filter(d=>d.legal).length
  let runs=innings.runs-log.reduce((n,d)=>n+d.runs,0)
  const points=new Map<number,number>()
  function record(){ if(balls>=0 && runs>=0 && (!rate || balls)) points.set(balls,rate?Number((runs*6/balls).toFixed(2)):runs) }
  record()
  for(const d of log){ if(d.legal) balls++; runs+=d.runs; record() }
  return points
}

function Trend({state:s,rate}:{state:MatchState;rate:boolean}) {
  const current=progression(s,rate)
  const first=s.innings1 ? progression(s.innings1,rate) : new Map<number,number>()
  const points=[...new Set([...current.keys(),...first.keys()])].sort((a,b)=>a-b).map(ball=>({ball,current:current.get(ball),first:first.get(ball)}))
  const extent=Math.max(6, s.legalBalls,s.innings1?.legalBalls??0)
  const step=Math.ceil(extent/36)*6
  const ticks=Array.from({length:Math.floor(extent/step)+1},(_,i)=>i*step)
  if(!points.length) return <p className="identity py-[5cqw] text-center text-[2cqw]">Waiting for the first legal ball</p>
  return <div className="identity studio-trend px-[2cqw] pt-[1cqw]">
    <div className="flex justify-between text-[1.65cqw] font-bold"><span className="text-bug-gold">{s.batting} · {s.runs}/{s.wickets} ({overs(s.legalBalls)})</span>{s.innings1 && <span className="text-[#8fb7e6]">{s.innings1.batting} · {s.innings1.runs}/{s.innings1.wickets} ({overs(s.innings1.legalBalls)})</span>}</div>
    <ChartContainer style={{'--chart-1':'#e0a63c','--chart-2':'#8fb7e6'} as React.CSSProperties} className="h-[22cqw] w-full" config={{current:{color:'var(--chart-1)'},first:{color:'var(--chart-2)'}}}>
      <LineChart data={points} margin={{left:0,right:12,top:8,bottom:0}}>
        <CartesianGrid vertical={false} strokeOpacity={.2}/>
        <XAxis dataKey="ball" type="number" domain={[0,extent]} ticks={ticks} tickFormatter={overs} tick={{fill:'currentColor',fontSize:'1.45cqw'}} tickLine={false} height={24}/>
        <YAxis width="auto" tickCount={4} tickLine={false} tick={{fill:'currentColor',fontSize:'1.45cqw'}}/>
        {(['first','current'] as const).map(k=><Line key={k} dataKey={k} stroke={`var(--color-${k})`} strokeWidth=".38cqw" dot={(k==='current'?current:first).size===1} isAnimationActive={false}/>)}
      </LineChart>
    </ChartContainer>
  </div>
}

export function StudioData(props:Props) {
  const {state:s,cue}=props
  if(cue.type.endsWith(' PLAYER CARD')) return <Individual {...props}/>
  if(!analysisTypes.includes(cue.type)) return null
  const a=analytics(s)
  const done=inningsStatus(s).complete || s.matchOver
  const rr=s.legalBalls?s.runs*6/s.legalBalls:0
  const projection=cue.type==='PROJECTED SCORE'
  const rate=cue.type==='RUN RATE'
  const footer=done?'Innings complete':s.target!=null?`Target ${s.target} · Need ${a.runsNeeded} from ${a.ballsLeft} balls`:`${a.ballsLeft} balls remaining · ${s.maxOvers} overs per side`
  return <Studio title={cue.type} detail={projection?`${s.batting} ${s.runs}/${s.wickets} · ${overs(s.legalBalls)} OV`:rate?'Runs per over':'Runs by over'} footer={footer}>
    {projection ? <div className="identity py-[4cqw] text-center">
      <p className="text-[1.7cqw] font-bold tracking-widest uppercase">{done?'Final score':s.legalBalls?`At current rate · ${rr.toFixed(2)} per over`:'Awaiting first legal ball'}</p>
      <p className="mb-[2cqw] font-condensed text-[9cqw] leading-none font-bold text-bug-gold">{done?s.runs:s.legalBalls?a.projected:'—'}</p>
      {!done && <Figures rows={[6,8,10,12].map(r=>[`${r} RPO`,Math.round(s.runs+r*a.ballsLeft/6)])}/>}
    </div> : <><Trend state={s} rate={rate}/><div className="pb-[1.5cqw]"><Figures rows={[[ 'Current RR',s.legalBalls?rr.toFixed(2):'—'],s.target!=null?['Required RR',done?'—':a.requiredRate?.toFixed(2)??'—']:['Projected',done?s.runs:s.legalBalls?a.projected:'—'],['Wickets left',inningsStatus(s).wicketsLeft]]}/></div></>}
  </Studio>
}
