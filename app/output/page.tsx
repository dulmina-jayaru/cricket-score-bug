'use client'

import useSWR from 'swr'
import { ScoreBug } from '@/components/score-bug'
import { demoMatch, type MatchState } from '@/lib/cricket'

const fetcher=(url:string)=>fetch(url).then(r=>r.json())
export default function OutputPage(){
  const {data}=useSWR<MatchState>('/api/match',fetcher,{refreshInterval:1000,fallbackData:demoMatch})
  if(!data) return null
  return <main className="relative flex min-h-screen items-end bg-[#182231] pb-10"><div className="w-full">{data.program&&data.program.type!=='SCORE BUG'?<div className="absolute inset-0 flex items-center justify-center"><div className="bg-bug-magenta px-14 py-7 text-center font-condensed text-6xl font-black text-white"><div>{data.program.title}</div>{data.program.detail&&<div className="mt-2 text-xl">{data.program.detail}</div>}</div></div>:null}<ScoreBug state={data}/></div></main>
}
