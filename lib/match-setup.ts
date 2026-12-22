import type { MatchState } from './cricket'

export type MatchSetup = Pick<MatchState, 'batting' | 'bowling' | 'striker' | 'nonStriker' | 'bowler' | 'maxOvers'>

export function setupError(setup: MatchSetup) {
  const names = [setup.batting, setup.bowling, setup.striker, setup.nonStriker, setup.bowler]
  if (names.some(n => typeof n !== 'string' || !n.trim() || n.length > 80)) return 'Enter both teams and all three opening players.'
  const normalized = names.map(n => n.trim().toLowerCase())
  if (normalized[0] === normalized[1]) return 'Choose two different teams.'
  if (new Set(normalized.slice(2)).size !== 3) return 'Choose three different opening players.'
  if (!Number.isInteger(setup.maxOvers) || setup.maxOvers < 1 || setup.maxOvers > 100) return 'Enter a whole number of overs between 1 and 100.'
}

export function initializeMatch(setup: MatchSetup, previous: MatchState): MatchState {
  const error = setupError(setup)
  if (error) throw new Error(error)
  const batting = setup.batting.trim().toUpperCase(), bowling = setup.bowling.trim().toUpperCase()
  return {
    id: crypto.randomUUID(), home: batting, away: bowling, batting, bowling,
    striker: setup.striker.trim(), nonStriker: setup.nonStriker.trim(), bowler: setup.bowler.trim(),
    maxOvers: setup.maxOvers, innings: 1, matchOver: false, runs: 0, wickets: 0, legalBalls: 0,
    strikerRuns: 0, strikerBalls: 0, nonStrikerRuns: 0, nonStrikerBalls: 0,
    bowlerRuns: 0, bowlerBalls: 0, bowlerWickets: 0, deliveries: [], undo: [],
    freeHit: false, preview: null, program: null, autoTake: previous.autoTake, ar3dEnabled: previous.ar3dEnabled,
  }
}
