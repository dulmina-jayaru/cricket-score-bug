import { drizzle } from 'drizzle-orm/node-postgres'
import { eq } from 'drizzle-orm'
import { pool } from '@/lib/db'
import { profiles } from '@/lib/player-table'
import { emptyStats, BATTING_STYLES, BOWLING_STYLES, ROLES, type Player } from '@/lib/cricket'

const db = drizzle(pool)
const bad = (error:string)=>Response.json({error},{status:400})
const validId = (id:unknown):id is string=>typeof id==='string' && /^[\w-]{1,100}$/.test(id)
function validImage(value:string) {
  if(/^\/players\/[a-z-]+\.webp$/.test(value)) return true
  try {
    const url = new URL(value)
    return url.protocol==='https:'&&!url.username&&!url.password
  } catch { return false }
}
export async function GET() {
  const rows=await db.select().from(profiles).orderBy(profiles.name)
  return Response.json(rows.map(({updatedAt,...p})=>({...p,stats:{...emptyStats(),...p.stats}})))
}

export async function PUT(request:Request) {
  const p:Player=await request.json().catch(()=>null)
  if(!p||!validId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80) return bad('Enter a player name of up to 80 characters.')
  if(p.country!=null&&(typeof p.country!=='string'||p.country.length>80))return bad('Invalid country.')
  if(!ROLES.some(r=>r.value===p.role)||(p.battingStyle!=null&&!BATTING_STYLES.includes(p.battingStyle))||(p.bowlingStyle!=null&&!BOWLING_STYLES.includes(p.bowlingStyle)))return bad('Check the role and playing styles.')
  if(p.jersey!=null&&(!Number.isInteger(p.jersey)||p.jersey<0||p.jersey>999))return bad('Jersey must be between 0 and 999.')
  if(p.imageUrl!=null&&(typeof p.imageUrl!=='string'||p.imageUrl.length>2048||(p.imageUrl&&!validImage(p.imageUrl))))return bad('Use a valid HTTPS photo link.')
  const stats=emptyStats()
  for(const key of Object.keys(stats) as (keyof typeof stats)[]){
    const v=p.stats?.[key]??stats[key]
    if(key==='bestBowling'){
      if(typeof v!=='string'||!/^(-|(?:10|\d)\/\d{1,4})$/.test(v))return bad('Use wickets/runs for best bowling, e.g. 3/21, or -.')
      stats.bestBowling=v
    }else{
      if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>10000000||(!['batAvg','batSR','bowlAvg','economy'].includes(key)&&!Number.isInteger(v)))return bad('Check the career statistics.')
      stats[key]=v
    }
  }
  const fields={name:p.name.trim(),country:p.country?.trim()||null,jersey:p.jersey??null,role:p.role,battingStyle:p.battingStyle??null,bowlingStyle:p.bowlingStyle??null,imageUrl:p.imageUrl||null,stats,updatedAt:new Date()}
  await db.insert(profiles).values({id:p.id,...fields}).onConflictDoUpdate({target:profiles.id,set:fields})
  return Response.json({ok:true})
}
export async function DELETE(request:Request){
  const id=new URL(request.url).searchParams.get('id')
  if(!validId(id))return bad('Invalid player id.')
  await db.delete(profiles).where(eq(profiles.id,id))
  return Response.json({ok:true})
}
