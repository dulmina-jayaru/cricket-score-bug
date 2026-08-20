import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import type { Tournament } from '@/lib/tournament'

const toTournament = (row: Record<string, unknown>): Tournament => ({
  id: String(row.id),
  name: String(row.name),
  shortName: String(row.short_name),
  format: row.format as Tournament['format'],
  status: row.status as Tournament['status'],
  overs: Number(row.overs),
  groupsCount: Number(row.groups_count),
  teams: row.teams as Tournament['teams'],
  fixtures: row.fixtures as Tournament['fixtures'],
  standings: row.standings as Tournament['standings'],
  createdAt: String(row.created_at),
  updatedAt: String(row.updated_at),
})

export async function GET() {
  const { rows } = await pool.query('SELECT * FROM broadcast_tournaments ORDER BY created_at DESC')
  return NextResponse.json(rows.map(toTournament))
}

export async function PUT(request: Request) {
  const tournament = await request.json() as Tournament
  if (!tournament.id || !tournament.name.trim() || !tournament.shortName.trim()) return NextResponse.json({ error: 'Tournament name and short name are required.' }, { status: 400 })
  await pool.query(
    `INSERT INTO broadcast_tournaments (id,name,short_name,format,status,overs,groups_count,teams,fixtures,standings,updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,now())
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,short_name=EXCLUDED.short_name,format=EXCLUDED.format,status=EXCLUDED.status,overs=EXCLUDED.overs,groups_count=EXCLUDED.groups_count,teams=EXCLUDED.teams,fixtures=EXCLUDED.fixtures,standings=EXCLUDED.standings,updated_at=now()`,
    [tournament.id, tournament.name.trim(), tournament.shortName.trim().toUpperCase(), tournament.format, tournament.status, tournament.overs, tournament.groupsCount, JSON.stringify(tournament.teams), JSON.stringify(tournament.fixtures), JSON.stringify(tournament.standings)],
  )
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Tournament id is required.' }, { status: 400 })
  await pool.query('DELETE FROM broadcast_tournaments WHERE id=$1', [id])
  return NextResponse.json({ ok: true })
}
