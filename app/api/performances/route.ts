import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'

export type MatchPerformance = {
  id: string
  matchId: string
  playerId: string
  playerName?: string
  teamId?: string
  opponentId?: string
  playedAt: string
  performance: {
    batRuns?: number; batBalls?: number; fours?: number; sixes?: number; out?: string
    bowlBalls?: number; bowlRuns?: number; bowlWickets?: number
  }
}

const toPerformance = (row: Record<string, unknown>): MatchPerformance => ({
  id: String(row.id), matchId: String(row.match_id), playerId: String(row.player_id), playerName: row.player_name ? String(row.player_name) : undefined,
  teamId: row.team_id ? String(row.team_id) : undefined, opponentId: row.opponent_id ? String(row.opponent_id) : undefined,
  playedAt: String(row.played_at), performance: row.performance as MatchPerformance['performance'],
})

export async function GET(request: Request) {
  const url = new URL(request.url)
  const playerId = url.searchParams.get('playerId')
  const matchId = url.searchParams.get('matchId')
  const values: string[] = []
  const clauses: string[] = []
  if (playerId) { values.push(playerId); clauses.push(`mp.player_id=$${values.length}`) }
  if (matchId) { values.push(matchId); clauses.push(`mp.match_id=$${values.length}`) }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
  const { rows } = await pool.query(`SELECT mp.*, bp.name AS player_name FROM broadcast_match_performances mp LEFT JOIN broadcast_players bp ON bp.id=mp.player_id ${where} ORDER BY mp.played_at DESC LIMIT 100`, values)
  return NextResponse.json(rows.map(toPerformance))
}

export async function PUT(request: Request) {
  const body = await request.json() as MatchPerformance
  if (!body.matchId || !body.playerId) return NextResponse.json({ error: 'Match and player are required.' }, { status: 400 })
  const id = body.id || `${body.matchId}:${body.playerId}`
  await pool.query(
    `INSERT INTO broadcast_match_performances (id,match_id,player_id,team_id,opponent_id,played_at,performance,updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,now())
     ON CONFLICT (match_id,player_id) DO UPDATE SET team_id=EXCLUDED.team_id,opponent_id=EXCLUDED.opponent_id,played_at=EXCLUDED.played_at,performance=EXCLUDED.performance,updated_at=now()`,
    [id, body.matchId, body.playerId, body.teamId ?? null, body.opponentId ?? null, body.playedAt || new Date().toISOString(), JSON.stringify(body.performance)],
  )
  return NextResponse.json({ ok: true })
}
