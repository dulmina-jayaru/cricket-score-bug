import {matchLinks} from '@/lib/match-links'
import {feedMatch,matchHistory} from '@/lib/live-match'
import {activeFigures,analytics,currentInnings,overs,runRate,type Player,type Team} from '@/lib/cricket'
import {inningsFeed,playerFeed} from '@/lib/match-feed'
import {tournaments} from '@/lib/tournament-store'
import {leaderboard} from '@/lib/tournament'
import {GET as loadTeams} from '../teams/route'
import {GET as loadPlayers} from '../players/route'
import {GET as loadRecords,type MatchPerformance} from '../performances/route'

const feeds=['all','match','score','innings','deliveries','players','teams','analytics','program','tournament','fixtures','standings','leaderboard','matches','tournaments']
function json(data:unknown,status=200){
  return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Authorization'}})
}
export async function GET(request:Request){
  const params=new URL(request.url).searchParams
  const feed=params.get('feed')??'all'
  const id=params.get('matchId'),tid=params.get('tournamentId')
  if(!feeds.includes(feed))return json({error:'Unknown feed',feeds},400)
  if([id,tid].some(v=>v!==null&&(!v||v.length>150)))return json({error:'Invalid ID'},400)
  try {
    if(feed==='matches'){
      const page=Number(params.get('page')??1)
      if(!Number.isInteger(page)||page<1||page>100000)return json({error:'Invalid page'},400)
      const {rows,hasMore,current}=await matchHistory('',page)
      return json({page,hasMore,current,matches:rows.map(({id,name,updated,state})=>({id,name,updated,fixture:state?.fixture,result:state?.result,links:matchLinks(id)}))})
    }
    if(feed==='tournaments')return json({tournaments:(await tournaments()).map(({id,name,shortName,status,format,overs})=>({id,name,shortName,status,format,overs}))})
    const eventOnly=['tournament','fixtures','standings','leaderboard'].includes(feed)
    if(tid&&!eventOnly)return json({error:'Use tournamentId with tournament, fixtures, standings or leaderboard'},400)
    const row=tid?null:await feedMatch(id)
    const s=row?.state
    if(!tid&&!s)return json({error:'Match not found'},404)
    const tournamentId=tid??s?.fixture?.tournamentId
    const event=tournamentId&&(eventOnly||feed==='all')?(await tournaments()).find(t=>t.id===tournamentId):null
    if(tid&&!event)return json({error:'Tournament not found'},404)
    const tournament=event?{...event,leaderboard:leaderboard(event)}:null
    if(eventOnly){
      const value=feed==='tournament'?tournament:feed==='fixtures'?event?.fixtures:feed==='standings'?event?.standings:tournament?.leaderboard
      return json({tournamentId:tournamentId??null,[feed]:value??null})
    }
    if(!s)return json({error:'Match not found'},404)
    const meta={version:1,matchId:s.id,updatedAt:row?.updated,links:matchLinks(s.id)}
    const match={name:row?.name,home:s.home,away:s.away,status:s.matchOver?'finished':'live',maxOvers:s.maxOvers,fixture:s.fixture??null,
      target:s.target??null,result:s.result??null,striker:s.striker,nonStriker:s.nonStriker,bowler:s.bowler,currentInnings:currentInnings(s)}
    const score={batting:s.batting,bowling:s.bowling,runs:s.runs,wickets:s.wickets,overs:overs(s.legalBalls),legalBalls:s.legalBalls,runRate:Number(runRate(s)),freeHit:s.freeHit,
      ...activeFigures(s)}
    const program={cue:s.program,ar3dEnabled:s.ar3dEnabled!==false}
    if(feed==='score')return json({...meta,score,target:match.target,result:match.result})
    if(feed==='match')return json({...meta,match,score})
    if(feed==='program')return json({...meta,program})
    if(feed==='analytics')return json({...meta,analytics:analytics(s)})
    const innings=inningsFeed(s)
    if(feed==='innings')return json({...meta,innings})
    if(feed==='deliveries')return json({...meta,deliveries:innings.flatMap(i=>i.deliveries.map(d=>({innings:i.number,...d})))})
    const clubs=await (await loadTeams()).json() as Team[]
    const teams=[s.home,s.away].map(code=>clubs.find(t=>t.shortName===code)).filter((team):team is Team=>!!team)
    if(feed==='teams')return json({...meta,teams})
    const url=new URL(request.url);url.search=new URLSearchParams({matchId:s.id}).toString()
    const [profiles,records]=await Promise.all([loadPlayers().then(r=>r.json() as Promise<Player[]>),loadRecords(new Request(url)).then(r=>r.json() as Promise<MatchPerformance[]>)])
    const players=playerFeed(innings,teams,profiles,records)
    if(feed==='players'){
      const name=params.get('player')?.toLowerCase(),team=params.get('team')
      return json({...meta,players:players.filter(p=>(!name||p.name.toLowerCase()===name||p.playerId===params.get('player'))&&(!team||p.team===team))})
    }
    return json({...meta,...match,match,score,innings,players,teams,records,tournament,analytics:analytics(s),program,portraits:s.portraits??{},feeds})
  } catch {return json({error:'Match feed unavailable'},503)}
}
