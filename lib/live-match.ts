import { desc, eq, ilike } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { pgTable, text, jsonb, timestamp } from 'drizzle-orm/pg-core'
import { pool } from './db'
import { demoMatch, type FixtureLink, type MatchState } from './cricket'
import { updateFixture } from './tournament-store'
import { initializeMatch, type MatchSetup } from './match-setup'

const db = drizzle(pool)
const matches = pgTable('broadcast_matches', {
  id: text('id').primaryKey(),
  name: text('name'),
  state: jsonb('state').$type<MatchState>(),
  updated: timestamp('updated_at', { withTimezone: true }),
})

export async function liveMatch(reader: Pick<typeof db, 'select'> = db) {
  const [row] = await reader
    .select({ state: matches.state })
    .from(matches)
    .orderBy(desc(matches.updated), desc(matches.id))
    .limit(1)
  return row?.state ?? demoMatch
}

export async function feedMatch(id: string | null) {
  const [row] = await db.select().from(matches).where(id ? eq(matches.id, id) : undefined)
    .orderBy(desc(matches.updated), desc(matches.id)).limit(1)
  return row
}

export async function matchHistory(query: string, page: number) {
  const size = 10
  const [latest] = await db
    .select({ id: matches.id })
    .from(matches)
    .orderBy(desc(matches.updated), desc(matches.id))
    .limit(1)
  const term = query.replace(/[\\%_]/g, '\\$&')
  const rows = await db
    .select()
    .from(matches)
    .where(term ? ilike(matches.name, `%${term}%`) : undefined)
    .orderBy(desc(matches.updated), desc(matches.id))
    .offset((page - 1) * size)
    .limit(size + 1)
  return { rows: rows.slice(0, size), hasMore: rows.length > size, current: latest?.id }
}

export async function saveLiveMatch(
  id: string,
  change: { setup: MatchSetup; fixture?: FixtureLink } | { state: MatchState },
) {
  return db.transaction(
    async (tx) => {
      const current = await liveMatch(tx)
      if (current.id !== id) return null
      const fresh = 'setup' in change
      const state = fresh ? initializeMatch(change.setup, current) : change.state
      if (!fresh && current.matchOver && !state.matchOver) return null
      if (fresh && current.fixture && !current.matchOver) return null
      state.fixture = fresh ? change.fixture : current.fixture
      if (state.fixture) {
        if (
          !fresh &&
          (state.home !== current.home || state.away !== current.away || state.maxOvers !== current.maxOvers)
        )
          return null
        if (!fresh && current.matchOver) {
          Object.assign(state, {
            ...current,
            preview: state.preview,
            program: state.program,
            autoTake: state.autoTake,
            ar3dEnabled: state.ar3dEnabled,
          })
        } else if (fresh || state.matchOver) {
          if (!(await updateFixture(tx, state.fixture, state, fresh))) return null
        }
      }
      const values = { id: state.id, name: `${state.home} v ${state.away}`, state, updated: new Date() }
      if (fresh || id === demoMatch.id) {
        await tx.insert(matches).values(values).onConflictDoUpdate({ target: matches.id, set: values })
      } else {
        await tx.update(matches).set(values).where(eq(matches.id, id))
      }
      return state
    },
    { isolationLevel: 'serializable' },
  )
}
