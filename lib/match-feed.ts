import {analytics, currentInnings, dismissalMeta, overs, runRate, scorecard, type MatchState, type Player, type Team, type BatterCard, type BowlerCard} from './cricket'
import type {MatchPerformance} from '@/app/api/performances/route'

export function inningsFeed(s: MatchState) {
  const first=s.innings1
  const history:MatchState[]=first?[{...s,...first,deliveries:first.deliveries??[],striker:'',nonStriker:'',bowler:'',target:undefined}]:[]
  return [...history,s].map(state=>{
    let balls=0,runs=0,wickets=0
    const deliveries=state.deliveries.map((d,index)=>{
      const ball=`${Math.floor(balls/6)}.${balls%6+1}`
      if(d.legal)balls++
      if(d.kind==='wicket')wickets++
      runs+=d.runs
      return {sequence:index+1,ball,id:d.id,type:d.kind,label:d.label,runs:d.runs,legal:d.legal,
        batter:d.batter,bowler:d.bowler,dismissal:d.dismissal,batterOut:d.batterOut,fielder:d.fielder,
        creditedWicket:d.kind==='wicket'&&!!d.dismissal&&dismissalMeta(d.dismissal).bowler,totalRuns:runs,totalWickets:wickets}
    })
    const {extras,perOver,fallOfWickets}=analytics(state)
    return {number:currentInnings(state),batting:state.batting,bowling:state.bowling,runs:state.runs,wickets:state.wickets,
      overs:overs(state.legalBalls),legalBalls:state.legalBalls,runRate:Number(runRate(state)),
      ...scorecard(state),extras,perOver,fallOfWickets,deliveries,deliveryLogComplete:balls===state.legalBalls&&runs===state.runs&&wickets===state.wickets}
  })
}

type PlayerRow={name:string;team:string;batting:BatterCard|null;bowling:BowlerCard|null;fielding:{innings:number;ball:string;dismissal?:string;batter?:string}[]}
export function playerFeed(innings:ReturnType<typeof inningsFeed>, teams:Team[], profiles:Player[], performances:MatchPerformance[]) {
  const rows=new Map<string,PlayerRow>()
  function row(team:string,name:string){
    const key=JSON.stringify([team,name])
    if(!rows.has(key))rows.set(key,{team,name,batting:null,bowling:null,fielding:[]})
    return rows.get(key)!
  }
  for(const i of innings){
    for(const b of i.batters)row(i.batting,b.name).batting=b
    for(const b of i.bowlers)row(i.bowling,b.name).bowling=b
    for(const d of i.deliveries)if(d.fielder)row(i.bowling,d.fielder).fielding.push({innings:i.number,ball:d.ball,dismissal:d.dismissal,batter:d.batterOut})
  }
  return Array.from(rows.values(),p=>{
    const team=teams.find(t=>t.shortName===p.team)
    const local=team?.players.find(v=>v.name===p.name)
    const candidates=profiles.filter(v=>v.name===p.name)
    const profile=candidates.find(v=>v.id===local?.id)??(candidates.length===1?candidates[0]:local)
    const records=performances.filter(r=>(!r.teamId||r.teamId===team?.id||r.teamId===p.team)&&(r.playerId===profile?.id||r.playerName===p.name))
    return {...p,playerId:profile?.id??null,profile:profile??null,runs:p.batting?.runs??0,wickets:p.bowling?.wickets??0,records}
  })
}
