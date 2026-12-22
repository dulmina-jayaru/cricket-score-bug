import { MAX_WICKETS, overs, resultText, scorecard, type MatchState } from './cricket'

export type TournamentFormat = 'league' | 'knockout' | 'groups_knockout'
export type TournamentStatus = 'draft' | 'active' | 'complete'
export type TournamentTeam = { id: string; name: string; shortName: string; group?: string }
export type TournamentFixture = {
  id: string
  round: number
  stage: 'league' | 'group' | 'quarterfinal' | 'semifinal' | 'final'
  group?: string
  homeId: string
  awayId: string
  status: 'scheduled' | 'live' | 'complete'
  matchId?: string
  winnerId?: string
  scores?: { code: string; runs: number; balls: number; score: string }[]
  result?: string
  players?: PlayerTotal[]
  replay?: boolean
}
export type PlayerTotal = {
  name: string
  team: string
  runs: number
  balls: number
  wickets: number
  conceded: number
  bowled: number
  points: number
  matches: number
}
export type Standing = {
  teamId: string
  group?: string
  played: number
  won: number
  lost: number
  tied: number
  points: number
  netRunRate: number
}
export type Tournament = {
  id: string
  name: string
  shortName: string
  format: TournamentFormat
  status: TournamentStatus
  overs: number
  groupsCount: number
  teams: TournamentTeam[]
  fixtures: TournamentFixture[]
  standings: Standing[]
  legs?: number
}
export function emptyTournament(): Tournament {
  return {
    id: crypto.randomUUID(),
    name: '',
    shortName: '',
    format: 'league',
    status: 'draft',
    overs: 20,
    groupsCount: 2,
    teams: [],
    fixtures: [],
    standings: [],
    legs: 1,
  }
}
export function tournamentError(t: Tournament) {
  const n = t.teams.length
  if (!Number.isInteger(t.overs) || t.overs < 1 || t.overs > 100) return 'Choose 1–100 overs.'
  if (n < 2 || n > 16) return 'Select 2 to 16 teams to preview the schedule.'
  if (new Set(t.teams.map((x) => x.shortName.trim().toUpperCase())).size !== n) return 'Team codes must be unique.'
  if (t.format === 'knockout' && ![2, 4, 8].includes(n)) return 'Choose 2, 4 or 8 teams for a knockout.'
  if (t.format === 'groups_knockout' && (![2, 4].includes(t.groupsCount) || n < t.groupsCount * 2))
    return 'Choose at least two teams per group.'
  if (![1, 2, 3, 4, 5].includes(t.legs ?? 1)) return 'Choose 1–5 games per pair.'
}
function bracket(ids: string[], round: number): TournamentFixture[] {
  return Array.from({ length: ids.length / 2 }, (_, i) => ({
    id: crypto.randomUUID(),
    round,
    stage: ids.length === 2 ? 'final' : ids.length === 4 ? 'semifinal' : 'quarterfinal',
    homeId: ids[i * 2],
    awayId: ids[i * 2 + 1],
    status: 'scheduled',
  }))
}
export function generateTournamentFixtures(t: Tournament) {
  const teams = t.teams.map((x, i) => ({
    ...x,
    group: t.format === 'groups_knockout' ? String.fromCharCode(65 + (i % t.groupsCount)) : undefined,
  }))
  const fixtures: TournamentFixture[] = []
  if (t.format === 'knockout')
    fixtures.push(
      ...bracket(
        teams.map((x) => x.id),
        1,
      ),
    )
  else
    for (const group of new Set(teams.map((x) => x.group))) {
      const ring = teams.filter((x) => x.group === group).map((x) => x.id)
      if (ring.length % 2) ring.push('')
      for (let leg = 0; leg < (group ? 1 : (t.legs ?? 1)); leg++)
        for (let r = 1; r < ring.length; r++) {
          for (let i = 0; i < ring.length / 2; i++) {
            const a = ring[i],
              b = ring[ring.length - 1 - i]
            if (a && b)
              fixtures.push({
                id: `${t.id}-${fixtures.length + 1}`,
                stage: group ? 'group' : 'league',
                group,
                round: r + leg * (ring.length - 1),
                homeId: leg % 2 ? b : a,
                awayId: leg % 2 ? a : b,
                status: 'scheduled',
              })
          }
          ring.splice(1, 0, ring.pop()!)
        }
    }
  return {
    teams,
    fixtures: fixtures.sort((a, b) => a.round - b.round),
    standings: standings({ ...t, teams, fixtures }),
  }
}
const key = (team: string, name: string) => JSON.stringify([team, name.trim().toLowerCase()])
function performances(state: MatchState) {
  const players = new Map<string, PlayerTotal>()
  function player(team: string, name: string) {
    const id = key(team, name)
    const p = players.get(id) ?? {
      name,
      team,
      runs: 0,
      balls: 0,
      wickets: 0,
      conceded: 0,
      bowled: 0,
      points: 0,
      matches: 1,
    }
    players.set(id, p)
    return p
  }
  for (const s of state.innings1 ? [state.innings1, state] : [state]) {
    const card = scorecard({ ...state, deliveries: s.deliveries ?? [], striker: '', nonStriker: '', bowler: '' })
    for (const b of card.batters) Object.assign(player(s.batting, b.name), { runs: b.runs, balls: b.balls })
    for (const b of card.bowlers)
      Object.assign(player(s.bowling, b.name), { wickets: b.wickets, bowled: b.balls, conceded: b.runs })
  }
  return [...players.values()].map((p) => ({ ...p, points: p.runs + 20 * p.wickets }))
}
export function leaderboard(t: Tournament) {
  const totals = new Map<string, PlayerTotal>()
  for (const f of t.fixtures)
    for (const p of f.players ?? []) {
      const id = key(p.team, p.name),
        row = totals.get(id)
      if (!row) totals.set(id, { ...p })
      else
        for (const k of ['runs', 'balls', 'wickets', 'conceded', 'bowled', 'points', 'matches'] as const)
          row[k] += p[k]
    }
  return [...totals.values()].sort((a, b) => b.points - a.points || b.runs - a.runs || a.balls - b.balls)
}
function standings(t: Tournament) {
  return t.teams
    .map((team) => {
      let won = 0,
        lost = 0,
        tied = 0,
        runs = 0,
        balls = 0,
        against = 0,
        defended = 0
      for (const f of t.fixtures) {
        if (
          f.status !== 'complete' ||
          ![f.homeId, f.awayId].includes(team.id) ||
          (t.format === 'groups_knockout' && f.stage !== 'group')
        )
          continue
        if (!f.winnerId) tied++
        else if (f.winnerId === team.id) won++
        else lost++
        if (f.result === 'No result') continue
        for (const s of f.scores ?? [])
          if (s.code === team.shortName) {
            runs += s.runs
            balls += s.balls
          } else {
            against += s.runs
            defended += s.balls
          }
      }
      return {
        teamId: team.id,
        group: team.group,
        played: won + lost + tied,
        won,
        lost,
        tied,
        points: won * 2 + tied,
        netRunRate: 6 * (runs / (balls || 1) - against / (defended || 1)),
      }
    })
    .sort(
      (a, b) =>
        (a.group ?? '').localeCompare(b.group ?? '') ||
        b.points - a.points ||
        b.won - a.won ||
        b.netRunRate - a.netRunRate,
    )
}
export function champions(t: Tournament) {
  if (t.status !== 'complete') return []
  if (t.format !== 'league')
    return t.teams.filter((x) => x.id === t.fixtures.find((f) => f.stage === 'final' && f.winnerId)?.winnerId)
  const top = t.standings[0]
  return t.teams.filter((team) =>
    t.standings.some(
      (r) =>
        r.teamId === team.id &&
        r.points === top.points &&
        r.won === top.won &&
        Math.abs(r.netRunRate - top.netRunRate) < 1e-9,
    ),
  )
}
export function finishFixture(t: Tournament, f: TournamentFixture, state: MatchState) {
  f.status = 'complete'
  f.result = resultText(state) ?? 'No result'
  f.players = performances(state)
  f.scores = (state.innings1 ? [state.innings1, state] : [state]).map((s) => ({
    code: s.batting,
    runs: s.runs,
    balls: s.wickets >= MAX_WICKETS ? t.overs * 6 : s.legalBalls,
    score: `${s.runs}/${s.wickets} (${overs(s.legalBalls)})`,
  }))
  if (state.innings1 && f.result !== 'No result' && state.runs !== state.innings1.runs) {
    const winner = state.runs > state.innings1.runs ? state.batting : state.bowling
    f.winnerId = t.teams.find((x) => x.shortName === winner)?.id
  }
  t.standings = standings(t)
  if (!f.winnerId && f.stage !== 'league' && f.stage !== 'group') {
    t.fixtures.push({
      id: crypto.randomUUID(),
      stage: f.stage,
      round: f.round,
      status: 'scheduled',
      homeId: f.homeId,
      awayId: f.awayId,
      replay: true,
    })
    return
  }
  if (t.fixtures.some((x) => x.status !== 'complete')) return
  if (f.stage === 'final' || f.stage === 'league') {
    t.status = 'complete'
    return
  }
  const next = Math.max(...t.fixtures.map((x) => x.round)) + 1
  if (f.stage === 'group') {
    const groups = Array.from({ length: t.groupsCount }, (_, i) =>
      t.standings.filter((x) => x.group === String.fromCharCode(65 + i)),
    )
    const ids = groups.flatMap((g, i) => [g[0].teamId, groups[(i + groups.length / 2) % groups.length][1].teamId])
    t.fixtures.push(...bracket(ids, next))
  } else
    t.fixtures.push(
      ...bracket(
        t.fixtures.filter((x) => x.stage === f.stage && x.winnerId).map((x) => x.winnerId!),
        next,
      ),
    )
}
