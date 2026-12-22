import { deleteSchedule, saveSchedule, tournaments } from '@/lib/tournament-store'
import type { TournamentTeam } from '@/lib/tournament'

const valid = (s: unknown, max: number) => typeof s === 'string' && !!s.trim() && s.length <= max
export async function GET() {
  return Response.json(await tournaments(), { headers: { 'Cache-Control': 'no-store' } })
}
export async function PUT(request: Request) {
  const input = await request.json().catch(() => null)
  if (
    !input ||
    !valid(input.id, 80) ||
    !valid(input.name, 90) ||
    !valid(input.shortName, 8) ||
    !Number.isInteger(input.overs) ||
    ![2, 4].includes(input.groupsCount) ||
    ![1, 2, 3, 4, 5].includes(input.legs ?? 1) ||
    !['league', 'knockout', 'groups_knockout'].includes(input.format) ||
    !Array.isArray(input.teams) ||
    input.teams.length < 2 ||
    input.teams.length > 16 ||
    !input.teams.every((team: TournamentTeam) => valid(team?.id, 150))
  )
    return Response.json({ error: 'Check the tournament name, format, teams and overs.' }, { status: 400 })
  const error = await saveSchedule(input)
  return error ? Response.json({ error }, { status: 409 }) : Response.json({ ok: true })
}
export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get('id')
  if (!id || !(await deleteSchedule(id)))
    return Response.json({ error: 'Tournament not found or a match is live.' }, { status: 409 })
  return Response.json({ ok: true })
}
