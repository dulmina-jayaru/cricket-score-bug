import { liveMatch, saveLiveMatch } from '@/lib/live-match'
import { setupError } from '@/lib/match-setup'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  return Response.json(await liveMatch(), { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } })
}

const conflict = () =>
  Response.json({ error: 'The active match changed. Refresh before continuing.' }, { status: 409 })

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!body?.setup || typeof body.id !== 'string')
    return Response.json({ error: 'Missing match setup.' }, { status: 400 })
  const error = setupError(body.setup)
  if (error) return Response.json({ error }, { status: 400 })
  const link = body.fixture
  if (link && (typeof link.tournamentId !== 'string' || typeof link.fixtureId !== 'string'))
    return Response.json({ error: 'Invalid fixture.' }, { status: 400 })
  const state = await saveLiveMatch(body.id, {
    setup: body.setup,
    fixture: link ? { tournamentId: link.tournamentId, fixtureId: link.fixtureId } : undefined,
  })
  if (!state)
    return Response.json(
      { error: 'Finish the current tournament match first, or refresh to check the fixture and teams.' },
      { status: 409 },
    )
  return Response.json(state, { status: 201, headers: { Location: `/api/matches/${encodeURIComponent(state.id)}` } })
}

export async function PUT(request: Request) {
  const state = await request.json().catch(() => null)
  if (
    typeof state?.id !== 'string' ||
    !Array.isArray(state.deliveries) ||
    !Array.isArray(state.undo) ||
    !['home', 'away', 'batting', 'bowling', 'striker', 'nonStriker', 'bowler'].every(
      (k) => typeof state[k] === 'string',
    ) ||
    !['runs', 'wickets', 'legalBalls', 'maxOvers'].every((k) => Number.isSafeInteger(state[k]) && state[k] >= 0)
  ) {
    return Response.json({ error: 'Invalid match state.' }, { status: 400 })
  }
  return (await saveLiveMatch(state.id, { state })) ? Response.json({ ok: true }) : conflict()
}
