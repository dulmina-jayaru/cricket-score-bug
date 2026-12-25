// Shared, environment-agnostic match engine. This module must NOT be marked
// 'use client': the API routes import demoMatch, and a client-only module would
// hand them a non-serializable client reference instead of the real object.
export type BallKind = 'run' | 'wide' | 'no-ball' | 'bye' | 'leg-bye' | 'wicket'
export type DismissalKind =
  | 'bowled' | 'caught' | 'caught-behind' | 'caught-bowled' | 'lbw'
  | 'stumped' | 'hit-wicket' | 'run-out' | 'run-out-direct' | 'retired-out' | 'obstructing'

export type Delivery = {
  id: string; kind: BallKind; runs: number; legal: boolean; label: string; batter: string; bowler: string
  dismissal?: DismissalKind; batterOut?: string; fielder?: string
}
export type GraphicCue = { type: string; title: string; detail?: string; playerStatMode?: 'career' | 'match'; takeId?: number } | null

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
  imageUrl?: string; jersey?: number; country?: string; battingStyle?: BattingStyle; bowlingStyle?: BowlingStyle; stats?: CareerStats
}
export type Team = { id: string; name: string; shortName: string; color: string; logoUrl?: string; players: Player[] }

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

// Summary of a completed innings, retained so the second innings can show the
// target, the innings-break graphic, and the final result.
export type InningsSummary = {
  innings: number; batting: string; bowling: string
  runs: number; wickets: number; legalBalls: number
}

export type FixtureLink = { tournamentId: string; fixtureId: string }
export type MatchState = {
  fixture?: FixtureLink
  id: string; home: string; away: string; batting: string; bowling: string
  runs: number; wickets: number; legalBalls: number; maxOvers: number; target?: number
  striker: string; nonStriker: string; bowler: string
  strikerRuns: number; strikerBalls: number; nonStrikerRuns: number; nonStrikerBalls: number
  bowlerRuns: number; bowlerWickets: number; bowlerBalls: number
  deliveries: Delivery[]; undo: Delivery[]; freeHit: boolean; autoTake: boolean
  preview: GraphicCue; program: GraphicCue
  // Controls whether intro/summary/winner cues render as animated 3D AR graphics
  // on the camera feed. Optional for backwards compatibility with saved matches.
  ar3dEnabled?: boolean
  // Innings 1 by default. Older persisted states omit these, so always read
  // them through the `currentInnings` / `completedInnings` helpers below.
  innings?: number
  portraits?: Record<string, string>
  innings1?: InningsSummary & { deliveries?: Delivery[] }
  result?: string
  matchOver?: boolean
}

export const MAX_WICKETS = 10
export const currentInnings = (s: MatchState) => s.innings ?? 1
export const completedInnings = (s: MatchState) => (s.innings1 ? [s.innings1] : [])

export type InningsStatus = {
  allOut: boolean; oversDone: boolean; targetReached: boolean
  complete: boolean; ballsLeft: number; wicketsLeft: number
}

// Whether the innings in progress has ended under the limited-overs rules.
export function inningsStatus(s: MatchState): InningsStatus {
  const allOut = s.wickets >= MAX_WICKETS
  const oversDone = s.legalBalls >= s.maxOvers * 6
  const targetReached = currentInnings(s) === 2 && s.target !== undefined && s.runs >= s.target
  return {
    allOut, oversDone, targetReached,
    complete: allOut || oversDone || targetReached,
    ballsLeft: Math.max(0, s.maxOvers * 6 - s.legalBalls),
    wicketsLeft: Math.max(0, MAX_WICKETS - s.wickets),
  }
}

// Result text in standard cricket phrasing, from the chasing side's position.
export function resultText(s: MatchState): string | undefined {
  if (currentInnings(s) !== 2 || s.target === undefined) return undefined
  const st = inningsStatus(s)
  if (s.runs >= s.target) return `${s.batting} won by ${st.wicketsLeft} wicket${st.wicketsLeft === 1 ? '' : 's'}`
  if (!st.complete) return undefined
  if (s.runs === s.target - 1) return 'Match tied'
  return `${s.bowling} won by ${s.target - 1 - s.runs} run${s.target - 1 - s.runs === 1 ? '' : 's'}`
}

export type NextInningsSetup = { striker: string; nonStriker: string; bowler: string }

// Close the first innings and open the second: sides swap, the chase target is
// set, and all live figures reset. The completed innings is kept as a summary
// and its per-player rows stay under innings 1 in the match database.
export function startNextInnings(s: MatchState, setup: NextInningsSetup): MatchState {
  if (s.matchOver || currentInnings(s) !== 1) return s
  const summary: InningsSummary = {
    innings: 1, batting: s.batting, bowling: s.bowling,
    runs: s.runs, wickets: s.wickets, legalBalls: s.legalBalls,
  }
  const cue: GraphicCue = {
    type: 'INNINGS BREAK', title: 'INNINGS BREAK',
    detail: `${s.batting} ${s.runs}-${s.wickets} (${overs(s.legalBalls)}) · ${s.bowling} need ${s.runs + 1}`,
  }
  return {
    ...s,
    innings: 2, innings1: { ...summary, deliveries: s.deliveries }, target: s.runs + 1,
    batting: s.bowling, bowling: s.batting,
    runs: 0, wickets: 0, legalBalls: 0,
    striker: setup.striker, nonStriker: setup.nonStriker, bowler: setup.bowler,
    strikerRuns: 0, strikerBalls: 0, nonStrikerRuns: 0, nonStrikerBalls: 0,
    bowlerRuns: 0, bowlerWickets: 0, bowlerBalls: 0,
    deliveries: [], undo: [], freeHit: false,
    result: undefined, matchOver: false,
    preview: cue, program: s.autoTake ? cue : s.program,
  }
}

export function endMatch(s: MatchState): MatchState {
  const result = resultText(s) ?? `${s.batting} ${s.runs}-${s.wickets} (${overs(s.legalBalls)})`
  const cue: GraphicCue = { type: 'MATCH SUMMARY', title: 'MATCH SUMMARY', detail: result }
  return { ...s, matchOver: true, result, preview: cue, program: s.autoTake ? cue : s.program }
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
  ], undo: [], freeHit: false, autoTake: true, ar3dEnabled: true, preview: null, program: null,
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

export type BatterCard = {
  name: string; runs: number; balls: number; fours: number; sixes: number
  strikeRate: number; out?: string; onStrike?: boolean; batting: boolean
}
export type BowlerCard = {
  name: string; balls: number; runs: number; wickets: number
  overs: string; economy: number; maidens: number; bowling: boolean
}
export type Scorecard = { batters: BatterCard[]; bowlers: BowlerCard[] }

// Per-match scorecard derived entirely from the delivery log, so it can never
// desync from the live score and is safe to rebuild after an undo.
export function scorecard(state: MatchState): Scorecard {
  const batters = new Map<string, BatterCard>()
  const bowlers = new Map<string, BowlerCard & { overRuns: number; overBalls: number }>()

  const bat = (name: string) => {
    let b = batters.get(name)
    if (!b) { b = { name, runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0, batting: false }; batters.set(name, b) }
    return b
  }
  const bowl = (name: string) => {
    let b = bowlers.get(name)
    if (!b) { b = { name, balls: 0, runs: 0, wickets: 0, overs: '0.0', economy: 0, maidens: 0, bowling: false, overRuns: 0, overBalls: 0 }; bowlers.set(name, b) }
    return b
  }

  for (const d of state.deliveries) {
    const b = bat(d.batter)
    // Byes / leg-byes / wides are never credited to the batter.
    if (d.kind === 'run' || d.kind === 'wicket') b.runs += d.runs
    if (d.legal) b.balls++
    if (d.kind === 'run' && d.runs === 4) b.fours++
    if (d.kind === 'run' && d.runs === 6) b.sixes++

    const w = bowl(d.bowler)
    if (d.legal) { w.balls++; w.overBalls++ }
    // Byes and leg-byes are not charged to the bowler.
    if (d.kind !== 'bye' && d.kind !== 'leg-bye') { w.runs += d.runs; w.overRuns += d.runs }
    if (d.kind === 'wicket' && d.dismissal && dismissalMeta(d.dismissal).bowler) w.wickets++
    if (w.overBalls === 6) {
      if (w.overRuns === 0) w.maidens++
      w.overRuns = 0; w.overBalls = 0
    }

    if (d.kind === 'wicket' && d.batterOut) bat(d.batterOut).out = dismissalText(d)
  }

  // Make sure the players currently in the middle always appear.
  for (const n of [state.striker, state.nonStriker]) if (n) bat(n)
  if (state.bowler) bowl(state.bowler)

  const batList = [...batters.values()].map((b) => ({
    ...b,
    strikeRate: b.balls ? Number(((b.runs / b.balls) * 100).toFixed(2)) : 0,
    onStrike: b.name === state.striker,
    batting: !b.out && (b.name === state.striker || b.name === state.nonStriker),
  }))
  const bowlList = [...bowlers.values()].map(({ overRuns: _r, overBalls: _b, ...w }) => ({
    ...w,
    overs: overs(w.balls),
    economy: w.balls ? Number((w.runs / (w.balls / 6)).toFixed(2)) : 0,
    bowling: w.name === state.bowler,
  }))
  return { batters: batList, bowlers: bowlList }
}

export function activeFigures(state: MatchState) {
  const { batters, bowlers } = scorecard(state)
  const batter = (name: string) => {
    const card = batters.find(b => b.name === name)
    return { name, runs: card?.runs ?? 0, balls: card?.balls ?? 0 }
  }
  const bowler = bowlers.find(b => b.name === state.bowler)
  return {
    striker: batter(state.striker), nonStriker: batter(state.nonStriker),
    bowler: { name: state.bowler, runs: bowler?.runs ?? 0, wickets: bowler?.wickets ?? 0,
      balls: bowler?.balls ?? 0, overs: bowler?.overs ?? '0.0' },
  }
}

export const MAX_LEGAL_BALLS_PER_OVER = 6

// Legal deliveries bowled by the current bowler in their current spell (the over
// in progress). Wides and no-balls are excluded because they must be re-bowled.
export function currentSpellLegalBalls(state: MatchState): number {
  let count = 0
  for (let i = state.deliveries.length - 1; i >= 0; i--) {
    const d = state.deliveries[i]
    if (d.bowler !== state.bowler) break
    if (d.legal) count++
  }
  return count
}
// Deliveries belonging to the over in progress. A just-completed over stays
// visible until the first ball of the next over is bowled, then the strip resets.
export function currentOverDeliveries(state: MatchState): Delivery[] {
  const { deliveries } = state
  let legal = 0
  let previousStart = 0
  let start = 0
  deliveries.forEach((d, i) => {
    if (!d.legal) return
    legal++
    if (legal % MAX_LEGAL_BALLS_PER_OVER === 0) {
      previousStart = start
      start = i + 1
    }
  })
  return deliveries.slice(start === deliveries.length ? previousStart : start)
}
export const overIsComplete = (state: MatchState) => currentSpellLegalBalls(state) >= MAX_LEGAL_BALLS_PER_OVER
// True when the bowler has already completed their six legal deliveries and
// another legal ball would push the over past the limit.
export const wouldExceedOver = (state: MatchState, kind: BallKind) =>
  kind !== 'wide' && kind !== 'no-ball' && currentSpellLegalBalls(state) >= MAX_LEGAL_BALLS_PER_OVER

export function undoBall(state: MatchState): MatchState {
  const last = state.deliveries.at(-1)
  if (!last) return state
  const deliveries = state.deliveries.slice(0, -1)

  // The batter who faced the removed delivery was on strike before it was bowled.
  let pair: string[] = [state.striker, state.nonStriker]
  if (last.kind === 'wicket' && last.batterOut) {
    // Send the dismissed batter back in and remove the replacement.
    const faced = new Set(deliveries.map((d) => d.batter))
    const incoming = pair.find((n) => n !== last.batterOut && !faced.has(n)) ?? pair.find((n) => n !== last.batter)
    pair = pair.map((n) => (n === incoming ? last.batterOut! : n))
  }
  const striker = last.batter
  const nonStriker = pair.find((n) => n !== striker) ?? state.nonStriker

  // Rebuild every derived figure from the reduced delivery log.
  const rebuilt: MatchState = { ...state, deliveries, striker, nonStriker, bowler: last.bowler }
  const card = scorecard(rebuilt)
  const sc = card.batters.find((b) => b.name === striker)
  const nsc = card.batters.find((b) => b.name === nonStriker)
  const bc = card.bowlers.find((b) => b.name === last.bowler)
  const prev = deliveries.at(-1)

  return {
    ...rebuilt,
    runs: deliveries.reduce((t, d) => t + d.runs, 0),
    wickets: deliveries.filter((d) => d.kind === 'wicket').length,
    legalBalls: deliveries.filter((d) => d.legal).length,
    strikerRuns: sc?.runs ?? 0, strikerBalls: sc?.balls ?? 0,
    nonStrikerRuns: nsc?.runs ?? 0, nonStrikerBalls: nsc?.balls ?? 0,
    bowlerRuns: bc?.runs ?? 0, bowlerWickets: bc?.wickets ?? 0, bowlerBalls: bc?.balls ?? 0,
    freeHit: prev?.kind === 'no-ball',
    undo: [last, ...state.undo],
  }
}

export function redoBall(state: MatchState): MatchState {
  const [next, ...rest] = state.undo
  if (!next) return state
  const replay = next.kind === 'wicket' && next.dismissal
    ? scoreWicket({ ...state, undo: rest }, {
        dismissal: next.dismissal,
        batterOut: next.batterOut === state.nonStriker ? 'nonStriker' : 'striker',
        runsCompleted: next.runs, crossed: false, fielder: next.fielder,
        newBatter: state.striker === next.batterOut ? state.nonStriker : state.striker,
      })
    : scoreDelivery({ ...state, undo: rest }, next.kind, next.kind === 'wide' || next.kind === 'no-ball' ? Math.max(0, next.runs - 1) : next.runs)
  return { ...replay, undo: rest }
}
