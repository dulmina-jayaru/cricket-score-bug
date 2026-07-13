import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'

export async function GET() {
  const result = await pool.query(
    'SELECT id, name, short_name, color, players FROM broadcast_teams ORDER BY name ASC'
  )
  const teams = result.rows.map((r) => ({
    id: r.id,
    name: r.name,
    shortName: r.short_name,
    color: r.color ?? '#1e73be',
    players: r.players ?? [],
  }))
  return NextResponse.json(teams)
}

export async function PUT(request: Request) {
  const team = await request.json()
  if (!team?.id || !team?.name?.trim() || !team?.shortName?.trim()) {
    return NextResponse.json({ error: 'Team name and short name are required.' }, { status: 400 })
  }
  await pool.query(
    `INSERT INTO broadcast_teams (id, name, short_name, color, players, updated_at)
     VALUES ($1,$2,$3,$4,$5,now())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name, short_name = EXCLUDED.short_name,
       color = EXCLUDED.color, players = EXCLUDED.players, updated_at = now()`,
    [team.id, team.name.trim(), team.shortName.trim(), team.color ?? '#1e73be', JSON.stringify(team.players ?? [])]
  )
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const { id } = await request.json()
  if (!id) return NextResponse.json({ error: 'Missing id.' }, { status: 400 })
  await pool.query('DELETE FROM broadcast_teams WHERE id = $1', [id])
  return NextResponse.json({ ok: true })
}
