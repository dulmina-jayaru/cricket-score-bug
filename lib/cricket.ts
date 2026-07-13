'use client'

export type BallKind = 'run' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'wicket'
export type Delivery = { id: string; kind: BallKind; runs: number; legal: boolean; label: string; batter: string; bowler: string }
export type GraphicCue = { type: string; title: string; detail?: string } | null
export type MatchState = {
  id: string; home: string; away: string; batting: string; bowling: string
  runs: number; wickets: number; legalBalls: number; maxOvers: number; target?: number
  striker: string; nonStriker: string; bowler: string
  strikerRuns: number; strikerBalls: number; nonStrikerRuns: number; nonStrikerBalls: number
  bowlerRuns: number; bowlerWickets: number; bowlerBalls: number
  deliveries: Delivery[]; undo: Delivery[]; freeHit: boolean; autoTake: boolean
  preview: GraphicCue; program: GraphicCue
}

export const demoMatch: MatchState = {
  id: 'icc-final-2026', home: 'IND', away: 'NZ', batting: 'IND', bowling: 'NZ', runs: 88, wickets: 0,
  legalBalls: 34, maxOvers: 20, striker: 'ABHISHEK', nonStriker: 'SAMSON', bowler: 'DUFFY',
  strikerRuns: 47, strikerBalls: 17, nonStrikerRuns: 33, nonStrikerBalls: 17,
  bowlerRuns: 31, bowlerWickets: 0, bowlerBalls: 10,
  deliveries: [
    { id:'d1',kind:'run',runs:4,legal:true,label:'4',batter:'ABHISHEK',bowler:'DUFFY' },
    { id:'d2',kind:'run',runs:6,legal:true,label:'6',batter:'ABHISHEK',bowler:'DUFFY' },
    { id:'d3',kind:'run',runs:4,legal:true,label:'4',batter:'ABHISHEK',bowler:'DUFFY' },
    { id:'d4',kind:'run',runs:2,legal:true,label:'2',batter:'ABHISHEK',bowler:'DUFFY' },
  ], undo: [], freeHit:false, autoTake:true, preview:null, program:null,
}

export function overs(balls:number) { return `${Math.floor(balls/6)}.${balls%6}` }
export function runRate(s:MatchState) { return s.legalBalls ? (s.runs/(s.legalBalls/6)).toFixed(2) : '0.00' }

export function scoreDelivery(state: MatchState, kind: BallKind, runs: number): MatchState {
  const legal = kind !== 'wide' && kind !== 'no-ball'
  const isWicket = kind === 'wicket'
  const totalRuns = runs + (kind === 'wide' || kind === 'no-ball' ? 1 : 0)
  const label = isWicket ? 'W' : kind === 'wide' ? `${totalRuns}Wd` : kind === 'no-ball' ? `${totalRuns}Nb` : kind === 'bye' ? `${runs}B` : kind === 'leg-bye' ? `${runs}Lb` : String(runs)
  const delivery: Delivery = { id: crypto.randomUUID(), kind, runs: totalRuns, legal, label, batter: state.striker, bowler: state.bowler }
  const batterRuns = kind === 'run' ? runs : 0
  const nextBalls = state.legalBalls + (legal ? 1 : 0)
  const swap = !isWicket && ((runs % 2 === 1) !== (legal && nextBalls % 6 === 0))
  const cue: GraphicCue = isWicket ? {type:'WICKET',title:'WICKET',detail:state.striker} : runs === 6 ? {type:'SIX',title:'SIX'} : runs === 4 ? {type:'FOUR',title:'FOUR'} : kind === 'no-ball' ? {type:'NO BALL',title:'NO BALL'} : null
  return {
    ...state, runs: state.runs + totalRuns, wickets: state.wickets + (isWicket ? 1 : 0), legalBalls: nextBalls,
    strikerRuns: state.strikerRuns + batterRuns, strikerBalls: state.strikerBalls + (legal ? 1 : 0),
    bowlerRuns: state.bowlerRuns + (kind === 'bye' || kind === 'leg-bye' ? 0 : totalRuns),
    bowlerWickets: state.bowlerWickets + (isWicket ? 1 : 0), bowlerBalls: state.bowlerBalls + (legal ? 1 : 0),
    striker: swap ? state.nonStriker : state.striker, nonStriker: swap ? state.striker : state.nonStriker,
    strikerRuns: swap ? state.nonStrikerRuns : state.strikerRuns + batterRuns,
    nonStrikerRuns: swap ? state.strikerRuns + batterRuns : state.nonStrikerRuns,
    strikerBalls: swap ? state.nonStrikerBalls : state.strikerBalls + (legal ? 1 : 0),
    nonStrikerBalls: swap ? state.strikerBalls + (legal ? 1 : 0) : state.nonStrikerBalls,
    deliveries: [...state.deliveries, delivery], undo: [], freeHit: kind === 'no-ball',
    preview: cue ?? state.preview, program: state.autoTake && cue ? cue : state.program,
  }
}

export function undoBall(state:MatchState): MatchState {
  const last = state.deliveries.at(-1); if (!last) return state
  return { ...state, runs: Math.max(0,state.runs-last.runs), wickets: Math.max(0,state.wickets-(last.kind==='wicket'?1:0)), legalBalls: Math.max(0,state.legalBalls-(last.legal?1:0)), deliveries: state.deliveries.slice(0,-1), undo:[last,...state.undo] }
}
