'use client'

import { IndiaFlag, NewZealandFlag } from './flags'
import type { MatchState } from '@/lib/cricket'
import { overs, runRate } from '@/lib/cricket'

export function ScoreBug({ state }: { state: MatchState }) {
  const currentOver = state.deliveries.slice(-6)
  return <div className="w-full select-none font-condensed">
    <div className="h-0.5 bg-bug-orange" />
    <div className="flex h-[58px] w-full items-stretch">
      <FlagBox>{state.batting === 'IND' ? <IndiaFlag className="h-8 w-12" /> : <NewZealandFlag className="h-8 w-12" />}</FlagBox><Bolt left="white" right="navy" />
      <section className="flex min-w-0 flex-1 flex-col justify-center gap-1 bg-bug-navy px-3 text-white">
        <Batter name={state.nonStriker} runs={state.nonStrikerRuns} balls={state.nonStrikerBalls} />
        <Batter name={state.striker} runs={state.strikerRuns} balls={state.strikerBalls} strike />
      </section><Bolt left="navy" right="cream" />
      <section className="flex min-w-[290px] flex-[1.15] flex-col items-center justify-center bg-bug-cream px-3 text-bug-navy">
        <div className="flex items-center gap-2 font-bold"><span>{state.bowling} v <strong>{state.batting}</strong></span><span className="inline-flex overflow-hidden rounded-sm text-white"><b className="bg-bug-magenta px-2 py-0.5 text-xl leading-none">{state.runs}-{state.wickets}</b><b className="flex items-center bg-bug-gold px-1.5">P</b></span><span className="text-base">{overs(state.legalBalls)} <small>OVERS</small></span></div>
        <strong className="text-xs">RUN RATE {runRate(state)}</strong>
      </section><Bolt left="navy" right="cream" flip />
      <section className="flex min-w-0 flex-1 flex-col justify-center gap-1 bg-bug-navy px-3 text-white">
        <div className="flex justify-between text-base"><b>{state.bowler}</b><b className="text-bug-gold">{state.bowlerWickets}-{state.bowlerRuns} <small>{overs(state.bowlerBalls)}</small></b></div>
        <div className="flex gap-1">{currentOver.map(d => <span key={d.id} className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${d.label==='6'?'bg-bug-magenta':'bg-cyan-400 text-bug-navy'}`}>{d.label}</span>)}</div>
      </section><Bolt left="white" right="navy" flip />
      <FlagBox>{state.bowling === 'NZ' ? <NewZealandFlag className="h-8 w-12" /> : <IndiaFlag className="h-8 w-12" />}</FlagBox>
    </div><div className="h-0.5 bg-bug-orange" />
  </div>
}
function FlagBox({children}:{children:React.ReactNode}) { return <div className="flex w-[76px] shrink-0 items-center justify-center bg-white">{children}</div> }
function Batter({name,runs,balls,strike}:{name:string;runs:number;balls:number;strike?:boolean}) { return <div className="flex items-center gap-2 leading-none"><span className="w-2 text-bug-gold">{strike?'◆':''}</span><b className="flex-1 text-base">{name}</b><b>{runs}</b><span className="text-xs text-white/60">{balls}</span></div> }
function Bolt({left,right,flip}:{left:'white'|'navy';right:'navy'|'cream';flip?:boolean}) { const c={white:'#fff',navy:'#16233f',cream:'#f4f0e8'}; return <div className="w-4 shrink-0" style={{backgroundColor:c[right],transform:flip?'scaleX(-1)':undefined}} aria-hidden><svg viewBox="0 0 18 100" preserveAspectRatio="none" className="h-full w-full"><polygon points="0,0 12,0 7,25 15,50 7,75 12,100 0,100" fill={c[left]}/><polygon points="12,0 16,0 11,25 18,50 11,75 16,100 12,100 8,75 15,50 8,25" fill="#f5a623"/></svg></div> }
