'use client'

import useSWR from 'swr'
import { fullFrame } from '@/components/studio-data'
import { ScoreBug } from '@/components/score-bug'
import { GraphicOverlay, type PlayerIndex } from '@/components/program-graphics'
import { demoMatch, type MatchState, type Player, type Team } from '@/lib/cricket'
import type { MatchPerformance } from '@/app/api/performances/route'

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
  const { data: globalPlayers = [] } = useSWR<Player[]>('/api/players', fetcher, { refreshInterval: 15000 })

  const state = data ?? demoMatch
  const { data: matchPerformances = [] } = useSWR<MatchPerformance[]>(`/api/performances?matchId=${encodeURIComponent(state.id)}`, fetcher, { refreshInterval: 1000 })
  const teamIndex: PlayerIndex = Object.fromEntries(teams.flatMap((t) => t.players.map((p) => [p.name, { player: p, team: t }] as const)))
  const globalIndex: PlayerIndex = Object.fromEntries(globalPlayers.map((player) => [player.name, { player, team: teamIndex[player.name]?.team ?? { id: 'global', name: player.country ?? 'Global Database', shortName: 'GLB', color: '#65c18c', players: [] } }]))
  const playerIndex: PlayerIndex = { ...teamIndex, ...globalIndex }
  const homeTeam = teams.find((t) => t.shortName === state.home)
  const awayTeam = teams.find((t) => t.shortName === state.away)

  return (
    <main className="grid h-dvh place-items-center overflow-hidden bg-[#0b1018]"><div className="relative aspect-video w-[min(100vw,177.77778dvh)] overflow-hidden bg-[#182231] [container-type:inline-size]">
      {error ? (
        <p className="absolute left-4 top-4 z-20 bg-[#d94f4f] px-3 py-1 text-xs font-bold text-white">
          OUTPUT OFFLINE — RETRYING
        </p>
      ) : null}
      <div className="absolute inset-0">
        <GraphicOverlay state={state} cue={state.program} playerIndex={playerIndex} matchPerformances={matchPerformances} playerStatMode={state.program?.playerStatMode ?? 'career'} ar3dEnabled={state.ar3dEnabled !== false} homeTeam={homeTeam} awayTeam={awayTeam} />
      </div>
      {!fullFrame(state.program) && (
        <div className="studio-score absolute inset-x-0 bottom-[4%]" style={{zoom:'tan(atan2(100cqw, 880px))'}}>
          <ScoreBug state={state} />
        </div>
      )}
    </div></main>
  )
}
