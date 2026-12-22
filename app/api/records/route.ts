import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { drizzle } from 'drizzle-orm/node-postgres'
import { eq, inArray, sql } from 'drizzle-orm'
import { profiles } from '@/lib/player-table'

export const dynamic = 'force-dynamic'

type Stats = {
  matches: number
  batRuns: number; batAvg: number; batSR: number; hundreds: number; fifties: number; highScore: number
  wickets: number; bowlAvg: number; economy: number; bestBowling: string; fiveWickets: number
}
type MatchRow = {
  player_name: string; bat_runs: number; bat_balls: number; out_desc: string | null
  bowl_balls: number; bowl_runs: number; bowl_wickets: number
}

const base: Stats = {
  matches: 0, batRuns: 0, batAvg: 0, batSR: 0, hundreds: 0, fifties: 0, highScore: 0,
  wickets: 0, bowlAvg: 0, economy: 0, bestBowling: '-', fiveWickets: 0,
}
const round = (n: number) => Number(n.toFixed(2))

// Career figures store averages rather than raw denominators, so the prior
// denominators are reconstructed from them before folding in the new match.
function merge(prev: Stats, m: MatchRow): Stats {
  const s = { ...base, ...prev }
  const priorOuts = s.batAvg > 0 ? s.batRuns / s.batAvg : 0
  const priorBallsFaced = s.batSR > 0 ? (s.batRuns / s.batSR) * 100 : 0
  const priorConceded = s.wickets > 0 && s.bowlAvg > 0 ? s.wickets * s.bowlAvg : 0
  const priorBallsBowled = s.economy > 0 ? (priorConceded / s.economy) * 6 : 0

  const batRuns = s.batRuns + m.bat_runs
  const outs = priorOuts + (m.out_desc ? 1 : 0)
  const ballsFaced = priorBallsFaced + m.bat_balls
  const wickets = s.wickets + m.bowl_wickets
  const conceded = priorConceded + m.bowl_runs
  const ballsBowled = priorBallsBowled + m.bowl_balls

  const [bestW, bestR] = s.bestBowling && s.bestBowling.includes('/')
    ? s.bestBowling.split('/').map(Number)
    : [-1, Infinity]
  const better = m.bowl_wickets > bestW || (m.bowl_wickets === bestW && m.bowl_runs < bestR)

  return {
    matches: s.matches + 1,
    batRuns,
    batAvg: outs > 0 ? round(batRuns / outs) : batRuns > 0 ? round(batRuns) : 0,
    batSR: ballsFaced > 0 ? round((batRuns / ballsFaced) * 100) : 0,
    hundreds: s.hundreds + (m.bat_runs >= 100 ? 1 : 0),
    fifties: s.fifties + (m.bat_runs >= 50 && m.bat_runs < 100 ? 1 : 0),
    highScore: Math.max(s.highScore, m.bat_runs),
    wickets,
    bowlAvg: wickets > 0 ? round(conceded / wickets) : 0,
    economy: ballsBowled > 0 ? round(conceded / (ballsBowled / 6)) : 0,
    // A wicketless spell never becomes a "best bowling" figure.
    bestBowling: m.bowl_wickets > 0 && better ? `${m.bowl_wickets}/${m.bowl_runs}` : s.bestBowling,
    fiveWickets: s.fiveWickets + (m.bowl_wickets >= 5 ? 1 : 0),
  }
}

// Folds a completed match into every matching player's all-time record. Figures
// are aggregated across BOTH innings first, because a match is a single career
// appearance no matter how many innings a player featured in.
const FULL_MATCH = 0

export async function POST(request: Request) {
  const { matchId } = (await request.json()) as { matchId?: string }
  if (!matchId) return NextResponse.json({ error: 'Missing matchId.' }, { status: 400 })
  const innings = FULL_MATCH

  const client = await pool.connect()
  try {
    const { rows: cards } = await client.query<MatchRow>(
      `SELECT player_name,
              SUM(bat_runs)::int     AS bat_runs,
              SUM(bat_balls)::int    AS bat_balls,
              SUM(bowl_balls)::int   AS bowl_balls,
              SUM(bowl_runs)::int    AS bowl_runs,
              SUM(bowl_wickets)::int AS bowl_wickets,
              MAX(out_desc)          AS out_desc
       FROM broadcast_scorecards WHERE match_id = $1
       GROUP BY player_name`,
      [matchId]
    )
    if (cards.length === 0) return NextResponse.json({ error: 'No match scorecard to commit.' }, { status: 400 })

    const byName = new Map(cards.map((c) => [c.player_name.trim().toLowerCase(), c]))
    const { rows: teams } = await client.query<{ id: string; players: { id: string; name: string; stats?: Stats }[] }>(
      'SELECT id, players FROM broadcast_teams'
    )

    await client.query('BEGIN')

    // The ledger makes this endpoint idempotent: a match can only ever be
    // folded into career records once, so a double click cannot double-count.
    const claim = await client.query(
      'INSERT INTO broadcast_record_commits (match_id, innings) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING match_id',
      [matchId, innings]
    )
    if (claim.rowCount === 0) {
      await client.query('ROLLBACK')
      return NextResponse.json(
        { error: 'This match has already been committed to career records.' },
        { status: 409 }
      )
    }

    const db = drizzle(client)
    const matched = await db.select().from(profiles).where(inArray(sql`lower(trim(${profiles.name}))`, [...byName.keys()])).orderBy(profiles.id).for('update')
    const updatedIds = new Set<string>()
    for (const profile of matched) {
      const card = byName.get(profile.name.trim().toLowerCase())
      if (!card) continue
      await db.update(profiles).set({ stats: merge(profile.stats, card), updatedAt: new Date() }).where(eq(profiles.id, profile.id))
      updatedIds.add(profile.id)
    }
    let updated = updatedIds.size
    for (const team of teams) {
      const players = team.players ?? []
      let touched = false
      const next = players.map((p) => {
        const m = byName.get((p.name ?? '').trim().toLowerCase())
        if (!m) return p
        touched = true
        if (!updatedIds.has(p.id)) updated++
        updatedIds.add(p.id)
        return { ...p, stats: merge({ ...base, ...p.stats }, m) }
      })
      if (touched) {
        await client.query('UPDATE broadcast_teams SET players = $1, updated_at = now() WHERE id = $2', [
          JSON.stringify(next), team.id,
        ])
      }
    }
    await client.query('COMMIT')
    return NextResponse.json({ ok: true, playersUpdated: updated })
  } catch (error) {
    await client.query('ROLLBACK')
    return NextResponse.json({ error: (error as Error).message }, { status: 500 })
  } finally {
    client.release()
  }
}
