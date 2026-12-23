'use client'

import { analytics, overs, scorecard, type GraphicCue, type MatchState, type Player, type Team } from '@/lib/cricket'
import { InningsSummaryScene, MatchIntroScene, WinnerScene } from './broadcast-scenes'
import { MatchSummary } from './match-summary'
import { CameraFeed } from './camera-feed'
import { StudioData, analysisTypes, fullFrame } from './studio-data'
import { EventTitle, MotionPanel, MotionSwap } from './broadcast-motion'
import type { MatchPerformance } from '@/app/api/performances/route'

export type PlayerIndex = Record<string, { player: Player; team: Team }>

const DATA_GRAPHICS = new Set(['PARTNERSHIP', 'RECENT OVERS', 'TARGET', 'SCORECARD', 'BATTING CARD', 'BOWLING CARD'])

// Accent color per cue type so each animated 3D card reads at a glance —
// wickets/dismissals in red, boundaries and milestones in gold, admin/info
// cues in blue.
function accentFor(type: string) {
  if (['WICKET', 'OUT', 'REVIEW'].includes(type)) return '#d94f4f'
  if (['FOUR', 'SIX', 'FIFTY', 'CENTURY'].includes(type)) return '#e9a928'
  if (['FREE HIT', 'NO BALL', 'NOT OUT'].includes(type)) return '#65c18c'
  if (DATA_GRAPHICS.has(type)) return '#e07a3f'
  return '#8fb7e6'
}

// Single source of truth for every on-air graphic, shared by the console
// monitors and the clean /output feed so the two can never drift apart.
// When AR 3D is enabled, every graphic — not just the intro/summary/winner
// scenes — is composited as an animated 3D card floating over the live
// camera feed, instead of a flat overlay sitting on top of it.
// Graphic type is sized in cqw so it scales with the monitor/output frame the
// overlay sits in, rather than the browser window.
export function GraphicOverlay(props: Parameters<typeof GraphicOverlayContent>[0]) {
  if (!props.cue || props.cue.type === 'SCORE BUG') return null
  return (
    <div className="absolute inset-0 [container-type:size]">
      <GraphicOverlayContent {...props} />
    </div>
  )
}

function GraphicOverlayContent({ state, cue, playerIndex = {}, matchPerformances = [], playerStatMode = 'career', ar3dEnabled = true, externalCamera, homeTeam, awayTeam }: { externalCamera?: boolean; state: MatchState; cue: GraphicCue; playerIndex?: PlayerIndex; matchPerformances?: MatchPerformance[]; playerStatMode?: 'career' | 'match'; ar3dEnabled?: boolean; homeTeam?: Team; awayTeam?: Team }) {
  if (!cue || cue.type === 'SCORE BUG') return null

  if (cue.type === 'MATCH SUMMARY') return <div className="absolute inset-0 motion-safe:animate-bug-in">
    <MatchSummary state={state} broadcast homeTeam={homeTeam} awayTeam={awayTeam}/>
  </div>

  if (analysisTypes.includes(cue.type) || cue.type.endsWith(' PLAYER CARD')) return <>
    {ar3dEnabled && !externalCamera && <CameraFeed />}
    <div className="analysis-glass absolute inset-x-0 top-0 bottom-[15%]">
      <StudioData key={`${cue.type}:${cue.takeId}`} state={state} cue={cue} entry={playerIndex[cue.detail ?? '']}/>
    </div>
  </>

  if (fullFrame(cue)) {
    const sceneKey = `${cue.type}:${cue.takeId ?? 0}`
    const sceneProps = { state, homeTeam, awayTeam }
    return (
      <div className={`absolute inset-0 ${ar3dEnabled ? '' : 'bg-[#101d30]'}`}>
        {ar3dEnabled && !externalCamera ? <CameraFeed /> : null}
        {cue.type === 'MATCH INTRO' ? <MatchIntroScene key={sceneKey} {...sceneProps} /> : null}
        {cue.type === 'INNINGS SUMMARY' ? <InningsSummaryScene key={sceneKey} {...sceneProps} /> : null}
        {cue.type === 'WINNER' ? <WinnerScene key={sceneKey} {...sceneProps} /> : null}
      </div>
    )
  }

  if (ar3dEnabled) {
    const accent = accentFor(cue.type)
    // Data panels and player cards still composite as glass 3D cards over the
    // feed. Simple event cues (FOUR/SIX/WICKET/…) are pure typography — render
    // them as a crisp 2D DOM overlay instead of routing through the 3D
    // <Html transform> layer, which rasterizes and blurs the text.
    const isPanel = cue.type === 'PLAYER CARD' || DATA_GRAPHICS.has(cue.type)
    if (!isPanel) {
      return (
        <div className="absolute inset-0">
          {!externalCamera && <CameraFeed />}
          <EventTitle key={`${cue.type}:${cue.detail ?? ''}:${cue.takeId ?? 0}`} title={cue.title} detail={cue.detail} accent={accent} />
        </div>
      )
    }
    // Panels render as native DOM (not drei <Html transform>, which rasterizes
    // the text into a scaled 3D plane and blurs it) so type stays pixel-sharp.
    const panelKey = `${cue.type}:${cue.detail ?? ''}:${cue.takeId ?? 0}`
    return (
      <div className="absolute inset-0">
        {!externalCamera && <CameraFeed />}
        {cue.type === 'PLAYER CARD' ? (
          <PlayerCard key={panelKey} name={cue.detail ?? ''} entry={cue.detail ? playerIndex[cue.detail] : undefined} performance={performanceFor(cue.detail, playerIndex, matchPerformances)} mode={cue.playerStatMode ?? playerStatMode} />
        ) : (
          <DataGraphic key={panelKey} state={state} type={cue.type} />
        )}
      </div>
    )
  }

  if (cue.type === 'PLAYER CARD') {
    return <PlayerCard name={cue.detail ?? ''} entry={cue.detail ? playerIndex[cue.detail] : undefined} performance={performanceFor(cue.detail, playerIndex, matchPerformances)} mode={cue.playerStatMode ?? playerStatMode} />
  }
  if (DATA_GRAPHICS.has(cue.type)) return <DataGraphic key={cue.type} state={state} type={cue.type} />
  return <EventTitle key={`${cue.type}:${cue.detail ?? ''}:${cue.takeId ?? 0}`} title={cue.title} detail={cue.detail} accent={accentFor(cue.type)} />
}

// Numeric stat values tick up on entrance; non-numeric ones (e.g. "5/23")
// simply fade in with the stagger.
function countAttr(value: number | string) {
  const text = String(value)
  return /^\d+(\.\d+)?$/.test(text) ? text : undefined
}

// Fixed-size (rem-based, not vw-based) player card content for the 3D AR
// card — the card itself is scaled uniformly in 3D space, so its inner
// content must use absolute units to stay legible at any card size.
function performanceFor(name: string | undefined, playerIndex: PlayerIndex, performances: MatchPerformance[]) {
  const playerId = name ? playerIndex[name]?.player.id : undefined
  return playerId ? performances.find((item) => item.playerId === playerId) : undefined
}

function PlayerCardContent({ name, entry, performance, mode }: { name: string; entry?: { player: Player; team: Team }; performance?: MatchPerformance; mode: 'career' | 'match' }) {
  const p = entry?.player
  const s = p?.stats
  const m = performance?.performance
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const accent = entry?.team.color || '#e9a928'
  return (
    <MotionPanel className="flex w-[14rem] items-stretch overflow-hidden text-white">
      <div data-motion="edge" className="flex w-12 shrink-0 items-center justify-center text-base font-black" style={{ backgroundColor: accent }}>{initials}</div>
      <div className="min-w-0 flex-1 p-2.5">
        <div data-motion="item" className="flex items-baseline gap-1.5">
          <b className="truncate text-sm tracking-wide">{name || '—'}</b>
          {p?.jersey ? <span className="text-[9px] text-white/50">#{p.jersey}</span> : null}
          {p?.captain ? <span className="bg-[#e9a928] px-1 text-[8px] font-black text-[#111923]">C</span> : null}
          {p?.keeper ? <span className="bg-[#65c18c] px-1 text-[8px] font-black text-[#111923]">WK</span> : null}
        </div>
        <p data-motion="item" className="truncate text-[9px] text-white/60">
          {entry?.team.name ?? ''}{p ? ` · ${p.role}` : ''}{p?.battingStyle ? ` · ${p.battingStyle}` : ''}
        </p>
        {mode === 'match' && m ? (
          <MotionSwap key="match" className="mt-1.5 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-1.5 text-center">
            <CardStatFixed label="RUNS" value={m.batRuns ?? '—'} /><CardStatFixed label="BALLS" value={m.batBalls ?? '—'} />
            <CardStatFixed label="FOURS" value={m.fours ?? '—'} /><CardStatFixed label="SIXES" value={m.sixes ?? '—'} />
            <CardStatFixed label="WKTS" value={m.bowlWickets ?? '—'} /><CardStatFixed label="BALLS" value={m.bowlBalls ?? '—'} />
            <CardStatFixed label="CONC" value={m.bowlRuns ?? '—'} /><CardStatFixed label="MODE" value="MATCH" />
          </MotionSwap>
        ) : mode === 'career' && s ? (
          <MotionSwap key="career" className="mt-1.5 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-1.5 text-center">
            <CardStatFixed label="MAT" value={s.matches} /><CardStatFixed label="RUNS" value={s.batRuns} />
            <CardStatFixed label="AVG" value={s.batAvg} /><CardStatFixed label="SR" value={s.batSR} />
            <CardStatFixed label="HS" value={s.highScore} /><CardStatFixed label="100/50" value={`${s.hundreds}/${s.fifties}`} />
            <CardStatFixed label="WKTS" value={s.wickets} /><CardStatFixed label="BEST" value={s.bestBowling} />
          </MotionSwap>
        ) : (
          <p data-motion="item" className="mt-1.5 text-[9px] text-[#e9a928]">No saved {mode} data.</p>
        )}
      </div>
    </MotionPanel>
  )
}
function CardStatFixed({ label, value }: { label: string; value: number | string }) {
  return <div><div className="text-[10px] font-black tabular-nums text-[#e9a928]" data-count={countAttr(value)}>{value}</div><div className="text-[7px] tracking-widest text-white/45">{label}</div></div>
}

// Fixed-size data graphic content for the 3D AR card — mirrors DataGraphic's
// layouts below but sized in rem/px so it stays legible inside a scaled card.
function DataGraphicContent({ state, type }: { state: MatchState; type: string }) {
  const a = analytics(state)
  const card = scorecard(state)
  const maxOver = Math.max(6, ...a.perOver.map((x) => x.runs))
  const rowLimit = type === 'BATTING CARD' || type === 'BOWLING CARD' ? 5 : 7
  return (
    <MotionPanel className="w-[14rem] overflow-hidden p-2.5 text-white">
      <div data-motion="item" className="mb-1.5 flex items-center gap-1.5">
        <span className="bg-bug-orange px-1.5 py-0.5 text-[8px] font-black tracking-widest text-[#111923]">{type}</span>
        <b className="truncate text-[10px] tracking-wide">{state.bowling} v {state.batting}</b>
      </div>

      {type === 'PARTNERSHIP' ? (
        <div data-motion="item" className="flex items-end justify-between gap-2">
          <div className="min-w-0"><p className="truncate text-sm font-black">{a.partnershipNames[0]} &amp; {a.partnershipNames[1]}</p><p className="text-[9px] text-white/60">CURRENT PARTNERSHIP</p></div>
          <b className="shrink-0 text-xl tabular-nums text-bug-gold"><span data-count={a.partnershipRuns}>{a.partnershipRuns}</span><small className="text-[10px] text-white/70"> ({a.partnershipBalls})</small></b>
        </div>
      ) : null}

      {type === 'TARGET' ? (
        <div data-motion="item" className="flex items-end justify-between gap-2">
          <div><p className="text-[9px] text-white/60">{state.batting} NEED</p><p className="text-xl font-black tabular-nums text-bug-gold"><span data-count={a.runsNeeded ?? undefined}>{a.runsNeeded ?? '—'}</span><small className="text-[10px] text-white/70"> runs</small></p></div>
          <div className="text-right"><p className="text-[9px] text-white/60">FROM</p><p className="text-sm font-black">{a.ballsLeft} balls</p><p className="text-[9px] text-white/60">REQ {a.requiredRate !== undefined ? a.requiredRate.toFixed(2) : '—'} · PROJ {a.projected}</p></div>
        </div>
      ) : null}

      {type === 'RECENT OVERS' ? (
        <div data-motion="item">
          <p className="mb-1 text-[9px] text-white/60">RUNS PER OVER (LAST 8)</p>
          <div className="flex h-14 items-end gap-1">
            {a.perOver.slice(-8).map((o) => (
              <div key={o.over} className="flex flex-1 flex-col items-center justify-end gap-0.5">
                <b className="text-[7px] text-bug-gold">{o.runs}</b>
                <div data-motion="bar" className={`w-full ${o.wickets ? 'bg-[#d94f4f]' : 'bg-bug-gold'}`} style={{ height: `${(o.runs / maxOver) * 100}%`, minHeight: 2 }} />
                <small className="text-[6px] text-white/50">{o.over}</small>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {type === 'SCORECARD' ? (
        <div data-motion="item" className="flex items-center justify-between gap-2">
          <div><p className="text-base font-black">{state.batting} {state.runs}-{state.wickets}</p><p className="text-[9px] text-white/60">{overs(state.legalBalls)} OVERS · RR {(state.legalBalls ? state.runs / (state.legalBalls / 6) : 0).toFixed(2)}</p></div>
          <div className="text-right text-[9px]"><p>EXTRAS {a.extras.total}</p><p className="text-white/60">wd {a.extras.wides} · nb {a.extras.noballs} · b {a.extras.byes} · lb {a.extras.legbyes}</p><p className="text-white/60">PROJ {a.projected}</p></div>
        </div>
      ) : null}

      {type === 'BATTING CARD' ? (
        <table className="w-full table-fixed text-[9px]">
          <thead><tr className="text-left text-white/50"><th className="w-[46%] font-normal">BATTER</th><th className="w-[14%] text-right font-normal">R</th><th className="w-[13%] text-right font-normal">B</th><th className="w-[27%] text-right font-normal">SR</th></tr></thead>
          <tbody>
            {card.batters.slice(0, rowLimit).map((b) => (
              <tr key={b.name} data-motion="row" className="border-t border-white/10">
                <td className="truncate py-0.5">{b.name}{b.onStrike && b.batting ? <span className="text-bug-gold"> *</span> : null}</td>
                <td className="text-right font-bold">{b.runs}</td><td className="text-right">{b.balls}</td>
                <td className="text-right text-bug-gold">{b.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {type === 'BOWLING CARD' ? (
        <table className="w-full table-fixed text-[9px]">
          <thead><tr className="text-left text-white/50"><th className="w-[46%] font-normal">BOWLER</th><th className="w-[18%] text-right font-normal">O</th><th className="w-[18%] text-right font-normal">W</th><th className="w-[18%] text-right font-normal">ECON</th></tr></thead>
          <tbody>
            {card.bowlers.slice(0, rowLimit).map((b) => (
              <tr key={b.name} data-motion="row" className="border-t border-white/10">
                <td className="truncate py-0.5">{b.name}{b.bowling ? <span className="text-bug-gold"> *</span> : null}</td>
                <td className="text-right">{b.overs}</td>
                <td className="text-right font-bold">{b.wickets}</td>
                <td className="text-right text-bug-gold">{b.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </MotionPanel>
  )
}

function PlayerCard({ name, entry, performance, mode }: { name: string; entry?: { player: Player; team: Team }; performance?: MatchPerformance; mode: 'career' | 'match' }) {
  const p = entry?.player
  const s = p?.stats
  const m = performance?.performance
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const accent = entry?.team.color || '#e9a928'
  return (
    <div className="absolute inset-x-[3%] bottom-[30%]">
      <MotionPanel className="player-glass flex items-stretch overflow-hidden text-bug-cream">
        <div data-motion="edge" className="flex w-[16%] shrink-0 items-center justify-center">
          <span className="grid size-[10cqw] place-items-center rounded-full border-[.35cqw] bg-bug-navy/80 text-[3cqw] font-black" style={{borderColor:accent}}>{initials}</span>
        </div>
        <div className="min-w-0 flex-1 p-[1.5cqw]">
          <div data-motion="item" className="flex items-baseline gap-2">
            <b className="truncate text-[2.1cqw] tracking-wide">{name || '—'}</b>
            {p?.jersey ? <span className="text-[1.05cqw] text-white/50">#{p.jersey}</span> : null}
            {p?.captain ? <span className="bg-[#e9a928] px-1 text-[0.825cqw] font-black text-[#111923]">C</span> : null}
            {p?.keeper ? <span className="bg-[#65c18c] px-1 text-[0.825cqw] font-black text-[#111923]">WK</span> : null}
          </div>
          <p data-motion="item" className="text-[1.125cqw] text-white/60">
            {entry?.team.name ?? ''}{p ? ` · ${p.role}` : ''}{p?.battingStyle ? ` · ${p.battingStyle}` : ''}
            {p?.bowlingStyle && p.bowlingStyle !== 'None' ? ` · ${p.bowlingStyle}` : ''}
          </p>
          {mode === 'match' && m ? (
            <MotionSwap key="match" className="mt-2 grid grid-cols-4 gap-2 border-t border-white/10 pt-2 text-center">
              <CardStat label="RUNS" value={m.batRuns ?? '—'} /><CardStat label="BALLS" value={m.batBalls ?? '—'} />
              <CardStat label="FOURS" value={m.fours ?? '—'} /><CardStat label="SIXES" value={m.sixes ?? '—'} />
              <CardStat label="WKTS" value={m.bowlWickets ?? '—'} /><CardStat label="BOWL BALLS" value={m.bowlBalls ?? '—'} />
              <CardStat label="CONCEDED" value={m.bowlRuns ?? '—'} /><CardStat label="MODE" value="MATCH" />
            </MotionSwap>
          ) : mode === 'career' && s ? (
            <MotionSwap key="career" className="mt-2 grid grid-cols-4 gap-2 border-t border-white/10 pt-2 text-center">
              <CardStat label="MAT" value={s.matches} /><CardStat label="RUNS" value={s.batRuns} />
              <CardStat label="AVG" value={s.batAvg} /><CardStat label="SR" value={s.batSR} />
              <CardStat label="HS" value={s.highScore} /><CardStat label="100/50" value={`${s.hundreds}/${s.fifties}`} />
              <CardStat label="WKTS" value={s.wickets} /><CardStat label="BEST" value={s.bestBowling} />
            </MotionSwap>
          ) : (
            <p data-motion="item" className="mt-2 text-[1.125cqw] text-[#e9a928]">No saved {mode} data for this player.</p>
          )}
        </div>
      </MotionPanel>
    </div>
  )
}
function CardStat({ label, value }: { label: string; value: number | string }) {
  return <div><div className="text-[1.9cqw] font-black tabular-nums text-bug-gold" data-count={countAttr(value)}>{value}</div><div className="text-[1.1cqw] tracking-widest text-bug-cream/85">{label}</div></div>
}

function DataGraphic({ state, type }: { state: MatchState; type: string }) {
  const a = analytics(state)
  const card = scorecard(state)
  const maxOver = Math.max(6, ...a.perOver.map((x) => x.runs))
  return (
    <div className="absolute inset-x-[4%] top-[6%] bottom-[30%] flex flex-col justify-center">
      <MotionPanel className="relative bg-[#0f1a2e]/95 p-[1.8cqw] pl-[calc(1.8cqw+4px)] text-white">
        <span data-motion="edge" className="absolute inset-y-0 left-0 w-1 bg-bug-orange" />
        <div data-motion="item" className="mb-2 flex items-center gap-2">
          <span className="bg-bug-orange px-2 py-0.5 text-[0.9cqw] font-black tracking-widest text-[#111923]">{type}</span>
          <b className="text-[1.2cqw] tracking-wide">{state.bowling} v {state.batting}</b>
        </div>

        {type === 'PARTNERSHIP' ? (
          <div className="flex items-end justify-between">
            <div><p className="text-[2.1cqw] font-black">{a.partnershipNames[0]} &amp; {a.partnershipNames[1]}</p><p className="text-[1.05cqw] text-white/60">CURRENT PARTNERSHIP</p></div>
            <b className="text-[3.3cqw] text-bug-gold">{a.partnershipRuns}<small className="text-[1.5cqw] text-white/70"> ({a.partnershipBalls})</small></b>
          </div>
        ) : null}

        {type === 'TARGET' ? (
          <div className="flex items-end justify-between">
            <div><p className="text-[1.05cqw] text-white/60">{state.batting} NEED</p><p className="text-[3.3cqw] font-black text-bug-gold">{a.runsNeeded ?? '—'}<small className="text-[1.5cqw] text-white/70"> runs</small></p></div>
            <div className="text-right"><p className="text-[1.05cqw] text-white/60">FROM</p><p className="text-[2.1cqw] font-black">{a.ballsLeft} balls</p><p className="text-[1.05cqw] text-white/60">REQ {a.requiredRate !== undefined ? a.requiredRate.toFixed(2) : '—'} · PROJ {a.projected}</p></div>
          </div>
        ) : null}

        {type === 'RECENT OVERS' ? (
          <div>
            <p className="mb-2 text-[1.05cqw] text-white/60">RUNS PER OVER (LAST 8)</p>
            <div className="flex h-[9cqw] items-end gap-1.5">
              {a.perOver.slice(-8).map((o) => (
                <div key={o.over} className="flex flex-1 flex-col items-center justify-end gap-1">
                  <b className="text-[0.9cqw] text-bug-gold">{o.runs}</b>
                  <div data-motion="bar" className={`w-full ${o.wickets ? 'bg-[#d94f4f]' : 'bg-bug-gold'}`} style={{ height: `${(o.runs / maxOver) * 100}%`, minHeight: 3 }} />
                  <small className="text-[0.825cqw] text-white/50">{o.over}</small>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {type === 'SCORECARD' ? (
          <div className="flex items-center justify-between">
            <div><p className="text-[2.7cqw] font-black">{state.batting} {state.runs}-{state.wickets}</p><p className="text-[1.05cqw] text-white/60">{overs(state.legalBalls)} OVERS · RR {(state.legalBalls ? state.runs / (state.legalBalls / 6) : 0).toFixed(2)}</p></div>
            <div className="text-right text-[1.05cqw]"><p>EXTRAS {a.extras.total}</p><p className="text-white/60">wd {a.extras.wides} · nb {a.extras.noballs} · b {a.extras.byes} · lb {a.extras.legbyes}</p><p className="text-white/60">PROJ {a.projected}</p></div>
          </div>
        ) : null}

        {type === 'BATTING CARD' ? (
          <table className="w-full text-[1.125cqw]">
            <thead><tr className="text-left text-white/50"><th className="font-normal">BATTER</th><th className="w-[10%] text-right font-normal">R</th><th className="w-[10%] text-right font-normal">B</th><th className="w-[8%] text-right font-normal">4s</th><th className="w-[8%] text-right font-normal">6s</th><th className="w-[14%] text-right font-normal">SR</th></tr></thead>
            <tbody>
              {card.batters.slice(0, 7).map((b) => (
                <tr key={b.name} data-motion="row" className="border-t border-white/10">
                  <td className="py-0.5">{b.name}{b.onStrike && b.batting ? <span className="text-bug-gold"> *</span> : null}{b.out ? <span className="ml-1 text-white/45">{b.out}</span> : null}</td>
                  <td className="text-right font-bold">{b.runs}</td><td className="text-right">{b.balls}</td>
                  <td className="text-right">{b.fours}</td><td className="text-right">{b.sixes}</td>
                  <td className="text-right text-bug-gold">{b.strikeRate.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}

        {type === 'BOWLING CARD' ? (
          <table className="w-full text-[1.125cqw]">
            <thead><tr className="text-left text-white/50"><th className="font-normal">BOWLER</th><th className="w-[12%] text-right font-normal">O</th><th className="w-[12%] text-right font-normal">R</th><th className="w-[12%] text-right font-normal">W</th><th className="w-[14%] text-right font-normal">ECON</th></tr></thead>
            <tbody>
              {card.bowlers.slice(0, 7).map((b) => (
                <tr key={b.name} data-motion="row" className="border-t border-white/10">
                  <td className="py-0.5">{b.name}{b.bowling ? <span className="text-bug-gold"> *</span> : null}</td>
                  <td className="text-right">{b.overs}</td><td className="text-right">{b.runs}</td>
                  <td className="text-right font-bold">{b.wickets}</td>
                  <td className="text-right text-bug-gold">{b.economy.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </MotionPanel>
    </div>
  )
}
