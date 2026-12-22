import { drizzle } from 'drizzle-orm/node-postgres'
import { eq, inArray, desc } from 'drizzle-orm'
import { pgTable, text, integer, jsonb, timestamp } from 'drizzle-orm/pg-core'
import { pool } from './db'
import { finishFixture, generateTournamentFixtures, tournamentError, type Tournament } from './tournament'
import type { FixtureLink, MatchState } from './cricket'

const db = drizzle(pool)
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
const events = pgTable('broadcast_tournaments', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  overs: integer('overs').notNull(),
  groupsCount: integer('groups_count').notNull(),
  format: text('format').$type<Tournament['format']>().notNull(),
  status: text('status').$type<Tournament['status']>().notNull(),
  teams: jsonb('teams').$type<Tournament['teams']>().notNull(),
  fixtures: jsonb('fixtures').$type<Tournament['fixtures']>().notNull(),
  standings: jsonb('standings').$type<Tournament['standings']>().notNull(),
  updated: timestamp('updated_at', { withTimezone: true }),
})
const teams = pgTable('broadcast_teams', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
})
export async function tournaments() {
  const rows = await db.select().from(events).orderBy(desc(events.updated))
  return rows.map((t) => ({
    ...t,
    legs:
      t.format === 'league'
        ? Math.max(1, Math.round((2 * t.fixtures.length) / (t.teams.length * (t.teams.length - 1))))
        : 1,
  }))
}
export async function saveSchedule(input: Tournament) {
  return db.transaction(async (tx) => {
    const [old] = await tx.select().from(events).where(eq(events.id, input.id)).for('update')
    if (old?.fixtures.some((f) => f.matchId)) return 'A started schedule cannot be replaced.'
    const ids = input.teams.map((x) => x.id)
    const squads = await tx.select().from(teams).where(inArray(teams.id, ids))
    if (squads.length !== ids.length) return 'Choose distinct teams from the team list.'
    const t: Tournament = {
      id: input.id,
      name: input.name.trim(),
      shortName: input.shortName.trim().toUpperCase(),
      overs: input.overs,
      groupsCount: input.groupsCount,
      format: input.format,
      legs: input.legs,
      status: 'draft',
      fixtures: [],
      standings: [],
      teams: ids.map((id) => {
        const squad = squads.find((x) => x.id === id)!
        return { ...squad, shortName: squad.shortName.trim().toUpperCase() }
      }),
    }
    const error = tournamentError(t)
    if (error) return error
    const { legs: _legs, ...fields } = t
    const row = { ...fields, ...generateTournamentFixtures(t), updated: new Date() }
    if (old) await tx.update(events).set(row).where(eq(events.id, t.id))
    else await tx.insert(events).values(row)
  })
}
export async function deleteSchedule(id: string) {
  return db.transaction(async (tx) => {
    const [t] = await tx.select().from(events).where(eq(events.id, id)).for('update')
    if (!t || t.fixtures.some((f) => f.status === 'live')) return false
    await tx.delete(events).where(eq(events.id, id))
    return true
  })
}
export async function updateFixture(tx: Tx, link: FixtureLink, state: MatchState, start: boolean) {
  const [t] = await tx.select().from(events).where(eq(events.id, link.tournamentId)).for('update')
  const f = t?.fixtures.find((x) => x.id === link.fixtureId)
  if (!t || !f || t.overs !== state.maxOvers || t.status === 'complete') return false
  const codes = t.teams.filter((x) => x.id === f.homeId || x.id === f.awayId).map((x) => x.shortName)
  if (!codes.includes(state.home) || !codes.includes(state.away) || state.home === state.away) return false
  if (start) {
    if (f.status !== 'scheduled' || t.fixtures.some((x) => x.status === 'live')) return false
    f.status = 'live'
    f.matchId = state.id
    t.status = 'active'
  } else {
    if (f.status !== 'live' || f.matchId !== state.id) return false
    const first = state.innings1
    if (
      first
        ? state.innings !== 2 ||
          first.batting !== state.home ||
          first.bowling !== state.away ||
          state.batting !== state.away ||
          state.bowling !== state.home ||
          state.target !== first.runs + 1 ||
          !Array.isArray(first.deliveries)
        : state.innings !== 1 || state.batting !== state.home || state.bowling !== state.away
    )
      return false
    for (const s of first ? [first, state] : [state]) {
      if (
        ![s.runs, s.wickets, s.legalBalls].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        s.wickets > 10 ||
        s.legalBalls > t.overs * 6
      )
        return false
      if (
        s.deliveries?.some(
          (d) =>
            !d ||
            typeof d.batter !== 'string' ||
            typeof d.bowler !== 'string' ||
            !Number.isSafeInteger(d.runs) ||
            d.runs < 0,
        )
      )
        return false
    }
    finishFixture(t, f, state)
  }
  await tx
    .update(events)
    .set({ status: t.status, fixtures: t.fixtures, standings: t.standings, updated: new Date() })
    .where(eq(events.id, t.id))
  return true
}
