import { BroadcastConsole } from '@/components/broadcast-console'
import { demoMatch, type MatchState } from '@/lib/cricket'
import { pool } from '@/lib/db'

export const dynamic = 'force-dynamic'

export default async function Page() {
  let initial: MatchState = demoMatch
  try {
    const result = await pool.query('SELECT state FROM broadcast_matches WHERE id = $1', [demoMatch.id])
    if (result.rows[0]?.state) initial = result.rows[0].state
  } catch {}
  return <BroadcastConsole initial={initial} />
}
