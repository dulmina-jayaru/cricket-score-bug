import { GET as liveFeed } from '../../live/route'
import { matchSections } from '@/lib/match-links'

export async function GET(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await context.params
  const [id, section = 'all'] = path
  if (path.length > 2 || (section !== 'all' && !matchSections.includes(section))) {
    return Response.json({ error: 'Unknown match endpoint', sections: matchSections }, { status: 404 })
  }
  const url = new URL(request.url)
  const query = url.searchParams
  if (['matchId', 'tournamentId', 'feed'].some(key => query.has(key))) {
    return Response.json({ error: 'Use the match ID and section in the URL path.' }, { status: 400 })
  }
  query.set('feed', id ? section : 'matches')
  if (id) query.set('matchId', id)
  return liveFeed(new Request(url, { headers: request.headers }))
}
