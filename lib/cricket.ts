'use client'

export type BallKind = 'run' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'wicket'
export type DismissalKind =
  | 'bowled' | 'caught' | 'caught-behind' | 'caught-bowled' | 'lbw'
  | 'stumped' | 'hit-wicket' | 'run-out' | 'run-out-direct' | 'retired-out' | 'obstructing'

export type Delivery = {
  id: string; kind: BallKind; runs: number; legal: boolean; label: string; batter: string; bowler: string
  dismissal?: DismissalKind; batterOut?: string; fielder?: string
}
export type GraphicCue = { type: string; title: string; detail?: string } | null

export type PlayerRole = 'batter' | 'bowler' | 'all-rounder' | 'wk-batter'
export type BattingStyle = 'Right-hand bat' | 'Left-hand bat'
export type BowlingStyle =
  | 'Right-arm fast' | 'Right-arm medium' | 'Right-arm off-spin' | 'Right-arm leg-spin'
  | 'Left-arm fast' | 'Left-arm medium' | 'Left-arm orthodox' | 'Left-arm wrist-spin' | 'None'

export type CareerStats = {
  matches: number
  batRuns: number; batAvg: number; batSR: number; hundreds: number; fifties: number; highScore: number
  wickets: number; bowlAvg: number; economy: number; bestBowling: string; fiveWickets: number
}
export type Player = {
  id: string; name: string; role: PlayerRole; captain?: boolean; keeper?: boolean
  jersey?: number; country?: string; battingStyle?: BattingStyle; bowlingStyle?: BowlingStyle; stats?: CareerStats
}
export type Team = { id: string; name: string; shortName: string; color: string; players: Player[] }

export const ROLES: { value: PlayerRole; label: string }[] = [
  { value: 'batter', label: 'Batter' },
  { value: 'bowler', label: 'Bowler' },
  { value: 'all-rounder', label: 'All-rounder' },
  { value: 'wk-batter', label: 'WK-batter' },
]
export const BATTING_STYLES: BattingStyle[] = ['Right-hand bat', 'Left-hand bat']
export const BOWLING_STYLES: BowlingStyle[] = [
  'Right-arm fast', 'Right-arm medium', 'Right-arm off-spin', 'Right-arm leg-spin',
  'Left-arm fast', 'Left-arm medium', 'Left-arm orthodox', 'Left-arm wrist-spin', 'None',
]

export function emptyStats(): CareerStats {
  return { matches: 0, batRuns: 0, batAvg: 0, batSR: 0, hundreds: 0, fifties: 0, highScore: 0, wickets: 0, bowlAvg: 0, economy: 0, bestBowling: '-', fiveWickets: 0 }
}
export function emptyTeam(): Team {
  return { id: `team-${Math.random().toString(36).slice(2, 9)}`, name: '', shortName: '', color: '#1e73be', players: [] }
}
export function newPlayer(): Player {
  return { id: `p-${Math.random().toString(36).slice(2, 9)}`, name: '', role: 'batter', battingStyle: 'Right-hand bat', bowlingStyle: 'None', stats: emptyStats() }
}

export type WicketInfo = {
  dismissal: DismissalKind
  batterOut: 'striker' | 'nonStriker'
  runsCompleted: number
  crossed: boolean
  fielder?: string
  newBatter: string
}

export type MatchState = {
  id: string; home: string; away: string; batting: string; bowling: string
  runs: number; wickets: number; legalBalls: number; maxOvers: number; target?: number
  striker: string; nonStriker: string; bowler: string
  strikerRuns: number; strikerBalls: number; nonStrikerRuns: number; nonStrikerBalls: number
  bowlerRuns: number; bowlerWickets: number; bowlerBalls: number
  deliveries: Delivery[]; undo: Delivery[]; freeHit: boolean; autoTake: boolean
  preview: GraphicCue; program: GraphicCue
}

// Dismissal metadata. `bowler` = credited to the bowler. `runOut` = fielding run out
// (bowler not credited, runs off the bat still count). `fielder` = requires a fielder name.
export const DISMISSALS: {
  kind: DismissalKind; label: string; short: string; bowler: boolean; runOut: boolean; fielder: boolean
}[] = [
  { kind: 'bowled', label: 'Bowled', short: 'b', bowler: true, runOut: false, fielder: false },
  { kind: 'caught', label: 'Caught', short: 'c', bowler: true, runOut: false, fielder: true },
  { kind: 'caught-behind', label: 'Caught Behind', short: 'c †', bowler: true, runOut: false, fielder: true },
  { kind: 'caught-bowled', label: 'Caught & Bowled', short: 'c & b', bowler: true, runOut: false, fielder: false },
  { kind: 'lbw', label: 'LBW', short: 'lbw', bowler: true, runOut: false, fielder: false },
  { kind: 'stumped', label: 'Stumped', short: 'st', bowler: true, runOut: false, fielder: true },
  { kind: 'hit-wicket', label: 'Hit Wicket', short: 'hit wkt', bowler: true, runOut: false, fielder: false },
  { kind: 'run-out', label: 'Run Out', short: 'run out', bowler: false, runOut: true, fielder: true },
  { kind: 'run-out-direct', label: 'Run Out (Direct Hit)', short: 'run out', bowler: false, runOut: true, fielder: true },
  { kind: 'retired-out', label: 'Retired Out', short: 'retired out', bowler: false, runOut: false, fielder: false },
  { kind: 'obstructing', label: 'Obstructing Field', short: 'obstr field', bowler: false, runOut: false, fielder: false },
]

export const dismissalMeta = (k: DismissalKind) => DISMISSALS.find((d) => d.kind === k)!
// On a free hit only non-bowler dismissals (run out / obstruction / retired) are allowed.
export const allowedOnFreeHit = (k: DismissalKind) => !dismissalMeta(k).bowler

export function dismissalText(d: Delivery): string {
  if (!d.dismissal) return ''
  const m = dismissalMeta(d.dismissal)
  if (m.runOut) return `run out${d.fielder ? ` (${d.fielder})` : ''}`
  if (d.dismissal === 'caught-bowled') return `c & b ${d.bowler}`
  if (m.fielder) return `${m.short}${d.fielder ? ` ${d.fielder}` : ''} b ${d.bowler}`
  if (m.bowler) return `${m.short} ${d.bowler}`
  return m.short
}

export const demoMatch: MatchState = {
  id: 'icc-final-2026', home: 'IND', away: 'NZ', batting: 'IND', bowling: 'NZ', runs: 88, wickets: 0,
  legalBalls: 34, maxOvers: 20, striker: 'ABHISHEK', nonStriker: 'SAMSON', bowler: 'DUFFY',
  strikerRuns: 47, strikerBalls: 17, nonStrikerRuns: 33, nonStrikerBalls: 17,
  bowlerRuns: 31, bowlerWickets: 0, bowlerBalls: 10,
  deliveries: [
    { id: 'd1', kind: 'run', runs: 4, legal: true, label: '4', batter: 'ABHISHEK', bowler: 'DUFFY' },
    { id: 'd2', kind: 'run', runs: 6, legal: true, label: '6', batter: 'ABHISHEK', bowler: 'DUFFY' },
    { id: 'd3', kind: 'run', runs: 4, legal: true, label: '4', batter: 'ABHISHEK', bowler: 'DUFFY' },
    { id: 'd4', kind: 'run', runs: 2, legal: true, label: '2', batter: 'ABHISHEK', bowler: 'DUFFY' },
  ], undo: [], freeHit: false, autoTake: true, preview: null, program: null,
}

export function overs(balls: number) { return `${Math.floor(balls / 6)}.${balls % 6}` }
export function runRate(s: MatchState) { return s.legalBalls ? (s.runs / (s.legalBalls / 6)).toFixed(2) : '0.00' }

export function scoreDelivery(state: MatchState, kind: BallKind, runs: number): MatchState {
  const legal = kind !== 'wide' && kind !== 'no-ball'
  const totalRuns = runs + (kind === 'wide' || kind === 'no-ball' ? 1 : 0)
  const label = kind === 'wide' ? `${totalRuns}Wd` : kind === 'no-ball' ? `${totalRuns}Nb` : kind === 'bye' ? `${runs}B` : kind === 'leg-bye' ? `${runs}Lb` : String(runs)
  const delivery: Delivery = { id: crypto.randomUUID(), kind, runs: totalRuns, legal, label, batter: state.striker, bowler: state.bowler }
  const batterRuns = kind === 'run' ? runs : 0
  const nextBalls = state.legalBalls + (legal ? 1 : 0)
  const swap = (runs % 2 === 1) !== (legal && nextBalls % 6 === 0)
  const cue: GraphicCue = runs === 6 ? { type: 'SIX', title: 'SIX' } : runs === 4 ? { type: 'FOUR', title: 'FOUR' } : kind === 'no-ball' ? { type: 'NO BALL', title: 'NO BALL' } : kind === 'wide' ? { type: 'WIDE', title: 'WIDE' } : null
  return {
    ...state, runs: state.runs + totalRuns, legalBalls: nextBalls,
    bowlerRuns: state.bowlerRuns + (kind === 'bye' || kind === 'leg-bye' ? 0 : totalRuns),
    bowlerBalls: state.bowlerBalls + (legal ? 1 : 0),
    striker: swap ? state.nonStriker : state.striker, nonStriker: swap ? state.striker : state.nonStriker,
    strikerRuns: swap ? state.nonStrikerRuns : state.strikerRuns + batterRuns,
    nonStrikerRuns: swap ? state.strikerRuns + batterRuns : state.nonStrikerRuns,
    strikerBalls: swap ? state.nonStrikerBalls : state.strikerBalls + (legal ? 1 : 0),
    nonStrikerBalls: swap ? state.strikerBalls + (legal ? 1 : 0) : state.nonStrikerBalls,
    deliveries: [...state.deliveries, delivery], undo: [], freeHit: kind === 'no-ball',
    preview: cue ?? state.preview, program: state.autoTake && cue ? cue : state.program,
  }
}

export function scoreWicket(state: MatchState, info: WicketInfo): MatchState {
  const meta = dismissalMeta(info.dismissal)
  // Free hit protects the batter from bowler dismissals.
  if (state.freeHit && meta.bowler) return state

  const runs = meta.runOut ? Math.max(0, info.runsCompleted || 0) : 0
  const legal = true
  const nextBalls = state.legalBalls + 1
  const overComplete = nextBalls % 6 === 0

  // Striker faces the delivery.
  const strikerFinalRuns = state.strikerRuns + runs
  const strikerFinalBalls = state.strikerBalls + 1

  // Resolve ends after any completed running / crossing.
  let strikerOnStrike = true
  if (runs % 2 === 1) strikerOnStrike = !strikerOnStrike
  if (info.crossed) strikerOnStrike = !strikerOnStrike

  let onName = strikerOnStrike ? state.striker : state.nonStriker
  let offName = strikerOnStrike ? state.nonStriker : state.striker
  let onRuns = strikerOnStrike ? strikerFinalRuns : state.nonStrikerRuns
  let offRuns = strikerOnStrike ? state.nonStrikerRuns : strikerFinalRuns
  let onBalls = strikerOnStrike ? strikerFinalBalls : state.nonStrikerBalls
  let offBalls = strikerOnStrike ? state.nonStrikerBalls : strikerFinalBalls

  // Replace the dismissed batter at whichever end they now stand.
  const outName = (meta.runOut ? info.batterOut : 'striker') === 'striker' ? state.striker : state.nonStriker
  if (onName === outName) { onName = info.newBatter; onRuns = 0; onBalls = 0 }
  else { offName = info.newBatter; offRuns = 0; offBalls = 0 }

  // End-of-over rotation.
  if (overComplete) {
    ;[onName, offName] = [offName, onName]
    ;[onRuns, offRuns] = [offRuns, onRuns]
    ;[onBalls, offBalls] = [offBalls, onBalls]
  }

  const delivery: Delivery = {
    id: crypto.randomUUID(), kind: 'wicket', runs, legal, label: 'W',
    batter: state.striker, bowler: state.bowler, dismissal: info.dismissal, batterOut: outName, fielder: info.fielder,
  }
  const cue: GraphicCue = {
    type: 'WICKET', title: meta.runOut ? 'RUN OUT' : 'WICKET',
    detail: `${outName} — ${dismissalText(delivery)}`,
  }

  return {
    ...state,
    runs: state.runs + runs,
    wickets: state.wickets + 1,
    legalBalls: nextBalls,
    striker: onName, strikerRuns: onRuns, strikerBalls: onBalls,
    nonStriker: offName, nonStrikerRuns: offRuns, nonStrikerBalls: offBalls,
    bowlerRuns: state.bowlerRuns + runs,
    bowlerWickets: state.bowlerWickets + (meta.bowler ? 1 : 0),
    bowlerBalls: state.bowlerBalls + 1,
    deliveries: [...state.deliveries, delivery], undo: [], freeHit: false,
    preview: cue, program: state.autoTake ? cue : state.program,
  }
}

export type OverBucket = { over: number; runs: number; wickets: number; balls: number }
export type Analytics = {
  partnershipRuns: number; partnershipBalls: number; partnershipNames: [string, string]
  extras: { wides: number; noballs: number; byes: number; legbyes: number; total: number }
  perOver: OverBucket[]
  fallOfWickets: { wicket: number; score: number; over: string; batter: string }[]
  ballsLeft: number; runsNeeded?: number; requiredRate?: number; projected: number
}

// All analytics are derived from the delivery log so they never desync from the live score.
export function analytics(state: MatchState): Analytics {
  const extras = { wides: 0, noballs: 0, byes: 0, legbyes: 0, total: 0 }
  const perOver: OverBucket[] = []
  const fallOfWickets: Analytics['fallOfWickets'] = []
  let legal = 0
  let running = 0
  let wkts = 0
  let partnershipRuns = 0
  let partnershipBalls = 0

  for (const d of state.deliveries) {
    const overIdx = Math.floor(legal / 6)
    let bucket = perOver[overIdx]
    if (!bucket) bucket = perOver[overIdx] = { over: overIdx + 1, runs: 0, wickets: 0, balls: 0 }
    running += d.runs
    bucket.runs += d.runs
    if (d.legal) { bucket.balls++; legal++ }
    if (d.kind === 'wide') extras.wides += d.runs
    else if (d.kind === 'no-ball') extras.noballs += d.runs
    else if (d.kind === 'bye') extras.byes += d.runs
    else if (d.kind === 'leg-bye') extras.legbyes += d.runs

    if (d.kind === 'wicket') {
      wkts++
      bucket.wickets++
      fallOfWickets.push({ wicket: wkts, score: running, over: overs(legal), batter: d.batterOut ?? d.batter })
      partnershipRuns = 0; partnershipBalls = 0
    } else {
      partnershipRuns += d.runs
      if (d.legal) partnershipBalls++
    }
  }
  extras.total = extras.wides + extras.noballs + extras.byes + extras.legbyes

  const ballsLeft = Math.max(0, state.maxOvers * 6 - state.legalBalls)
  const projected = state.legalBalls ? Math.round((state.runs / state.legalBalls) * state.maxOvers * 6) : 0
  const runsNeeded = state.target ? Math.max(0, state.target - state.runs) : undefined
  const requiredRate = state.target && ballsLeft ? (runsNeeded! / (ballsLeft / 6)) : undefined

  return {
    partnershipRuns, partnershipBalls, partnershipNames: [state.striker, state.nonStriker],
    extras, perOver, fallOfWickets, ballsLeft, runsNeeded, requiredRate, projected,
  }
}

export function undoBall(state: MatchState): MatchState {
  const last = state.deliveries.at(-1); if (!last) return state
  return { ...state, runs: Math.max(0, state.runs - last.runs), wickets: Math.max(0, state.wickets - (last.kind === 'wicket' ? 1 : 0)), legalBalls: Math.max(0, state.legalBalls - (last.legal ? 1 : 0)), deliveries: state.deliveries.slice(0, -1), undo: [last, ...state.undo] }
}
