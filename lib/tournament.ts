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
  matchId?: string
  homeScore?: string
  awayScore?: string
  winnerId?: string
  status: 'scheduled' | 'live' | 'complete'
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
  createdAt?: string
  updatedAt?: string
}

export function generateTournamentFixtures(tournament: Pick<Tournament, 'id' | 'format' | 'teams' | 'groupsCount'>) {
  const teams = tournament.teams.map((team, index) => ({
    ...team,
    group: tournament.format === 'groups_knockout'
      ? String.fromCharCode(65 + (index % Math.max(1, tournament.groupsCount)))
      : undefined,
  }))
  const fixtures: TournamentFixture[] = []
  let fixtureIndex = 0
  const addRoundRobin = (pool: TournamentTeam[], stage: 'league' | 'group', group?: string) => {
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        fixtures.push({
          id: `${tournament.id}-fixture-${fixtureIndex += 1}`,
          round: i + 1,
          stage,
          group,
          homeId: pool[i].id,
          awayId: pool[j].id,
          status: 'scheduled',
        })
      }
    }
  }
  if (tournament.format === 'league') addRoundRobin(teams, 'league')
  if (tournament.format === 'groups_knockout') {
    for (let groupIndex = 0; groupIndex < Math.max(1, tournament.groupsCount); groupIndex += 1) {
      const group = String.fromCharCode(65 + groupIndex)
      addRoundRobin(teams.filter((team) => team.group === group), 'group', group)
    }
  }
  if (tournament.format !== 'league') {
    const bracketTeams = tournament.format === 'knockout' ? teams : teams.slice(0, Math.min(4, teams.length))
    const stage = bracketTeams.length > 4 ? 'quarterfinal' : bracketTeams.length > 2 ? 'semifinal' : 'final'
    for (let index = 0; index + 1 < bracketTeams.length; index += 2) {
      fixtures.push({ id: `${tournament.id}-fixture-${fixtureIndex += 1}`, round: 1, stage, homeId: bracketTeams[index].id, awayId: bracketTeams[index + 1].id, status: 'scheduled' })
    }
  }
  return { teams, fixtures, standings: teams.map((team) => ({ teamId: team.id, group: team.group, played: 0, won: 0, lost: 0, tied: 0, points: 0, netRunRate: 0 })) }
}

export function emptyTournament(): Tournament {
  return { id: crypto.randomUUID(), name: '', shortName: '', format: 'league', status: 'draft', overs: 20, groupsCount: 2, teams: [], fixtures: [], standings: [] }
}
