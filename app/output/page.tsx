'use client'

import useSWR from 'swr'
import { ScoreBug } from '@/components/score-bug'
import { GraphicOverlay, type PlayerIndex } from '@/components/program-graphics'
import { demoMatch, type MatchState, type Team } from '@/lib/cricket'

// Always bypass every cache layer: this feed must reflect the console instantly.
const fetcher = (url: string) =>
  fetch(url, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } }).then((r) => r.json())

export default function OutputPage() {
  const { data, error } = useSWR<MatchState>('/api/match', fetcher, {
    refreshInterval: 500,
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    keepPreviousData: true,
    fallbackData: demoMatch,
  })
  const { data: teams = [] } = useSWR<Team[]>('/api/teams', fetcher, { refreshInterval: 15000 })

  const state = data ?? demoMatch
  const playerIndex: PlayerIndex = Object.fromEntries(
    teams.flatMap((t) => t.players.map((p) => [p.name, { player: p, team: t }] as const))
  )
  const homeTeam = teams.find((t) => t.shortName === state.home)
  const awayTeam = teams.find((t) => t.shortName === state.away)

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#182231]">
      {error ? (
        <p className="absolute left-4 top-4 z-20 bg-[#d94f4f] px-3 py-1 text-xs font-bold text-white">
          OUTPUT OFFLINE — RETRYING
        </p>
      ) : null}
      <div className="absolute inset-0">
        <GraphicOverlay state={state} cue={state.program} playerIndex={playerIndex} ar3dEnabled={state.ar3dEnabled !== false} homeTeam={homeTeam} awayTeam={awayTeam} />
      </div>
      <div className="absolute inset-x-0 bottom-[4%]">
        <ScoreBug state={state} />
      </div>
    </main>
  )
}
