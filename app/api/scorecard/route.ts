import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'

export const dynamic = 'force-dynamic'

// Per-match scorecard: only this match's figures for each player who played.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const matchId = params.get('matchId')
  if (!matchId) return NextResponse.json({ error: 'Missing matchId.' }, { status: 400 })
  // Omit `innings` to get every innings of the match.
  const innings = params.get('innings')
  const result = await pool.query(
    `SELECT player_name, team, innings, bat_runs, bat_balls, fours, sixes, out_desc,
            bowl_balls, bowl_runs, bowl_wickets
     FROM broadcast_scorecards
     WHERE match_id = $1 AND ($2::int IS NULL OR innings = $2::int)
     ORDER BY innings ASC, bat_runs DESC, bowl_wickets DESC`,
    [matchId, innings ? Number(innings) : null]
  )
  return NextResponse.json(result.rows)
}

type Row = {
  name: string; team?: string
  batRuns?: number; batBalls?: number; fours?: number; sixes?: number; out?: string
  bowlBalls?: number; bowlRuns?: number; bowlWickets?: number
}

// Writes the derived match scorecard. Rows are replaced so an undo in the
// console cannot leave stale figures behind in the match database.
export async function PUT(request: Request) {
  const { matchId, innings = 1, rows } = (await request.json()) as { matchId?: string; innings?: number; rows?: Row[] }
  if (!matchId || !Array.isArray(rows)) {
    return NextResponse.json({ error: 'matchId and rows are required.' }, { status: 400 })
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM broadcast_scorecards WHERE match_id = $1 AND innings = $2', [matchId, innings])
    for (const r of rows) {
      if (!r?.name) continue
      await client.query(
        `INSERT INTO broadcast_scorecards
           (match_id, player_name, team, innings, bat_runs, bat_balls, fours, sixes, out_desc,
            bowl_balls, bowl_runs, bowl_wickets, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now())`,
        [
          matchId, r.name, r.team ?? null, innings,
          r.batRuns ?? 0, r.batBalls ?? 0, r.fours ?? 0, r.sixes ?? 0, r.out ?? null,
          r.bowlBalls ?? 0, r.bowlRuns ?? 0, r.bowlWickets ?? 0,
        ]
      )
    }
    await client.query('COMMIT')
    return NextResponse.json({ ok: true, saved: rows.length })
  } catch (error) {
    await client.query('ROLLBACK')
    return NextResponse.json({ error: (error as Error).message }, { status: 500 })
  } finally {
    client.release()
  }
}
