import { NextResponse } from 'next/server'
import { pool } from '@/lib/db'
import { demoMatch } from '@/lib/cricket'

export async function GET() {
  const result = await pool.query('SELECT state FROM broadcast_matches WHERE id = $1', [demoMatch.id])
  return NextResponse.json(result.rows[0]?.state ?? demoMatch)
}

export async function PUT(request: Request) {
  const state = await request.json()
  await pool.query(
    `INSERT INTO broadcast_matches (id, name, state, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()`,
    [state.id, `${state.home} v ${state.away}`, JSON.stringify(state)]
  )
  return NextResponse.json({ ok: true })
}
