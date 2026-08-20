import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { emptyStats, type Player } from '@/lib/cricket'

const toPlayer = (row: Record<string, unknown>): Player => ({
  id: String(row.id),
  name: String(row.name),
  country: row.country ? String(row.country) : undefined,
  role: row.role as Player['role'],
  battingStyle: row.batting_style as Player['battingStyle'],
  bowlingStyle: row.bowling_style as Player['bowlingStyle'],
  jersey: row.jersey === null ? undefined : Number(row.jersey),
  stats: { ...emptyStats(), ...(row.career_stats as Player['stats']) },
})

export async function GET() {
  const { rows } = await pool.query('SELECT * FROM broadcast_players ORDER BY name ASC')
  return NextResponse.json(rows.map(toPlayer))
}

export async function PUT(request: Request) {
  const player = await request.json() as Player
  if (!player.id || !player.name.trim()) return NextResponse.json({ error: 'Player name is required.' }, { status: 400 })
  await pool.query(
    `INSERT INTO broadcast_players (id,name,country,role,batting_style,bowling_style,jersey,career_stats,updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,now())
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,country=EXCLUDED.country,role=EXCLUDED.role,batting_style=EXCLUDED.batting_style,bowling_style=EXCLUDED.bowling_style,jersey=EXCLUDED.jersey,career_stats=EXCLUDED.career_stats,updated_at=now()`,
    [player.id, player.name.trim(), player.country ?? null, player.role, player.battingStyle ?? null, player.bowlingStyle ?? null, player.jersey ?? null, JSON.stringify(player.stats ?? emptyStats())],
  )
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Player id is required.' }, { status: 400 })
  await pool.query('DELETE FROM broadcast_players WHERE id=$1', [id])
  return NextResponse.json({ ok: true })
}
