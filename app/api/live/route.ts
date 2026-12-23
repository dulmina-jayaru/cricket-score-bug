import { liveMatch } from '@/lib/live-match'
import { currentInnings, overs, type Delivery, type InningsSummary } from '@/lib/cricket'

const headers = { 'Access-Control-Allow-Origin': '*' }

function inningsFeed(s: InningsSummary & { deliveries?: Delivery[] }) {
  let balls = 0, runs = 0
  const deliveries = (s.deliveries ?? []).map((d, index) => {
    const ball = `${Math.floor(balls / 6)}.${balls % 6 + 1}`
    if (d.legal) balls++
    runs += d.runs
    return { sequence: index + 1, ball, id: d.id, type: d.kind, runs: d.runs, legal: d.legal,
      batter: d.batter, bowler: d.bowler, dismissal: d.dismissal, batterOut: d.batterOut,
      fielder: d.fielder, totalRuns: runs }
  })
  return { number: s.innings, batting: s.batting, bowling: s.bowling, runs: s.runs,
    wickets: s.wickets, overs: overs(s.legalBalls), legalBalls: s.legalBalls, deliveries }
}

export async function GET() {
  try {
    const s = await liveMatch()
    const innings = [...(s.innings1 ? [inningsFeed(s.innings1)] : []), inningsFeed({...s, innings: currentInnings(s)})]
    return Response.json({version: 1, matchId: s.id, home: s.home, away: s.away,
      status: s.matchOver ? 'finished' : 'live', maxOvers: s.maxOvers, target: s.target ?? null,
      result: s.result ?? null, striker: s.striker, nonStriker: s.nonStriker, bowler: s.bowler,
      innings }, {headers: {...headers, 'Cache-Control':'public, max-age=1, s-maxage=3'}})
  } catch {
    return Response.json({error:'Match feed unavailable'}, {status:503, headers})
  }
}
