'use client'

import { analytics, overs, scorecard, type GraphicCue, type MatchState, type Player, type Team } from '@/lib/cricket'
import { Broadcast3D, type Broadcast3DMode } from './broadcast-3d'
import { CameraFeed } from './camera-feed'
import { ARCard3D } from './ar-card-3d'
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
export function GraphicOverlay({ state, cue, playerIndex = {}, matchPerformances = [], playerStatMode = 'career', ar3dEnabled = true, homeTeam, awayTeam }: { state: MatchState; cue: GraphicCue; playerIndex?: PlayerIndex; matchPerformances?: MatchPerformance[]; playerStatMode?: 'career' | 'match'; ar3dEnabled?: boolean; homeTeam?: Team; awayTeam?: Team }) {
  if (!cue || cue.type === 'SCORE BUG') return null

  if (cue.type === 'MATCH INTRO' || cue.type === 'INNINGS SUMMARY' || cue.type === 'WINNER') {
    if (ar3dEnabled) {
      const mode = cue.type as Broadcast3DMode
      return (
        <div className="absolute inset-0">
          <CameraFeed />
          <Broadcast3D
            mode={mode}
            state={state}
            homeLabel={state.home}
            awayLabel={state.away}
            homeColor={homeTeam?.color}
            awayColor={awayTeam?.color}
            homeLogoUrl={homeTeam?.logoUrl}
            awayLogoUrl={awayTeam?.logoUrl}
            reducedMotion={false}
            transparent
          />
        </div>
      )
    }
    return <div className="absolute inset-0 flex items-center justify-center bg-[#101d30]">
      <div className="animate-fade-up border-l-4 border-bug-gold bg-[#0b1526]/95 px-8 py-5 text-center text-white shadow-xl">
        <p className="text-[0.65vw] font-bold tracking-[0.35em] text-bug-gold">2D CAMERA GRAPHIC</p>
        <b className="mt-2 block text-[2.2vw] tracking-wider">{cue.title}</b>
        {cue.detail ? <span className="mt-1 block text-[0.95vw] text-white/65">{cue.detail}</span> : null}
      </div>
    </div>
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
          <CameraFeed />
          <EventTitleOverlay key={`${cue.type}:${cue.detail ?? ''}`} title={cue.title} detail={cue.detail} accent={accent} />
        </div>
      )
    }
    return (
      <div className="absolute inset-0">
        <CameraFeed />
        <ARCard3D
          key={`${cue.type}:${cue.detail ?? ''}`}
          accent={accent}
          width={3.4}
          panel
        >
          {cue.type === 'PLAYER CARD' ? (
            <PlayerCardContent name={cue.detail ?? ''} entry={cue.detail ? playerIndex[cue.detail] : undefined} performance={performanceFor(cue.detail, playerIndex, matchPerformances)} mode={cue.playerStatMode ?? playerStatMode} />
          ) : (
            <DataGraphicContent state={state} type={cue.type} />
          )}
        </ARCard3D>
      </div>
    )
  }

  if (cue.type === 'PLAYER CARD') {
    return <PlayerCard name={cue.detail ?? ''} entry={cue.detail ? playerIndex[cue.detail] : undefined} performance={performanceFor(cue.detail, playerIndex, matchPerformances)} mode={cue.playerStatMode ?? playerStatMode} />
  }
  if (DATA_GRAPHICS.has(cue.type)) return <DataGraphic state={state} type={cue.type} />
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="animate-fade-up bg-bug-magenta px-8 py-4 text-center text-3xl font-black tracking-wider text-white">
        <div>{cue.title}</div>
        {cue.detail ? <div className="mt-1 text-sm">{cue.detail}</div> : null}
      </div>
    </div>
  )
}

// Crisp 2D typographic overlay for every simple event cue (FOUR, SIX, WICKET,
// FREE HIT, NO BALL, REVIEW, OUT, NOT OUT, FIFTY, CENTURY, TOSS, RESULT,
// INNINGS BREAK). Rendered directly in the DOM (not through the 3D
// <Html transform> layer) so the text stays razor-sharp, and it plays a
// self-contained in → hold → out animation so the graphic clears itself.
function EventTitleOverlay({ title, detail, accent }: { title: string; detail?: string; accent: string }) {
  const chars = Array.from(title)
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <div className="broadcast-event flex flex-col items-center gap-[0.9vw] text-center">
        <b
          className="broadcast-event-title font-condensed text-[7vw] font-black uppercase leading-[0.85] tracking-[0.04em]"
          style={{ color: accent, WebkitTextStroke: '1px rgba(0,0,0,0.35)' }}
          aria-label={title}
        >
          {chars.map((ch, i) => (
            <span
              key={`${ch}-${i}`}
              className="broadcast-event-char inline-block"
              style={{ animationDelay: `${i * 45}ms` }}
              aria-hidden
            >
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </b>
        <span className="broadcast-event-rule" style={{ backgroundColor: accent, boxShadow: `0 0 16px ${accent}` }} />
        {detail ? (
          <span className="broadcast-event-detail font-sans text-[1.5vw] font-bold uppercase tracking-[0.22em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
            {detail}
          </span>
        ) : null}
      </div>
    </div>
  )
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
    <div className="flex w-[14rem] items-stretch overflow-hidden text-white">
      <div className="flex w-12 shrink-0 items-center justify-center text-base font-black" style={{ backgroundColor: accent }}>{initials}</div>
      <div className="min-w-0 flex-1 p-2.5">
        <div className="flex items-baseline gap-1.5">
          <b className="truncate text-sm tracking-wide">{name || '—'}</b>
          {p?.jersey ? <span className="text-[9px] text-white/50">#{p.jersey}</span> : null}
          {p?.captain ? <span className="bg-[#e9a928] px-1 text-[8px] font-black text-[#111923]">C</span> : null}
          {p?.keeper ? <span className="bg-[#65c18c] px-1 text-[8px] font-black text-[#111923]">WK</span> : null}
        </div>
        <p className="truncate text-[9px] text-white/60">
          {entry?.team.name ?? ''}{p ? ` · ${p.role}` : ''}{p?.battingStyle ? ` · ${p.battingStyle}` : ''}
        </p>
        {mode === 'match' && m ? (
          <div className="mt-1.5 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-1.5 text-center">
            <CardStatFixed label="RUNS" value={m.batRuns ?? '—'} /><CardStatFixed label="BALLS" value={m.batBalls ?? '—'} />
            <CardStatFixed label="FOURS" value={m.fours ?? '—'} /><CardStatFixed label="SIXES" value={m.sixes ?? '—'} />
            <CardStatFixed label="WKTS" value={m.bowlWickets ?? '—'} /><CardStatFixed label="BALLS" value={m.bowlBalls ?? '—'} />
            <CardStatFixed label="CONC" value={m.bowlRuns ?? '—'} /><CardStatFixed label="MODE" value="MATCH" />
          </div>
        ) : mode === 'career' && s ? (
          <div className="mt-1.5 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-1.5 text-center">
            <CardStatFixed label="MAT" value={s.matches} /><CardStatFixed label="RUNS" value={s.batRuns} />
            <CardStatFixed label="AVG" value={s.batAvg} /><CardStatFixed label="SR" value={s.batSR} />
            <CardStatFixed label="HS" value={s.highScore} /><CardStatFixed label="100/50" value={`${s.hundreds}/${s.fifties}`} />
            <CardStatFixed label="WKTS" value={s.wickets} /><CardStatFixed label="BEST" value={s.bestBowling} />
          </div>
        ) : (
          <p className="mt-1.5 text-[9px] text-[#e9a928]">No saved {mode} data.</p>
        )}
      </div>
    </div>
  )
}
function CardStatFixed({ label, value }: { label: string; value: number | string }) {
  return <div><div className="text-[10px] font-black text-[#e9a928]">{value}</div><div className="text-[7px] tracking-widest text-white/45">{label}</div></div>
}

// Fixed-size data graphic content for the 3D AR card — mirrors DataGraphic's
// layouts below but sized in rem/px so it stays legible inside a scaled card.
function DataGraphicContent({ state, type }: { state: MatchState; type: string }) {
  const a = analytics(state)
  const card = scorecard(state)
  const maxOver = Math.max(6, ...a.perOver.map((x) => x.runs))
  const rowLimit = type === 'BATTING CARD' || type === 'BOWLING CARD' ? 5 : 7
  return (
    <div className="w-[14rem] overflow-hidden p-2.5 text-white">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="bg-bug-orange px-1.5 py-0.5 text-[8px] font-black tracking-widest text-[#111923]">{type}</span>
        <b className="truncate text-[10px] tracking-wide">{state.bowling} v {state.batting}</b>
      </div>

      {type === 'PARTNERSHIP' ? (
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0"><p className="truncate text-sm font-black">{a.partnershipNames[0]} &amp; {a.partnershipNames[1]}</p><p className="text-[9px] text-white/60">CURRENT PARTNERSHIP</p></div>
          <b className="shrink-0 text-xl text-bug-gold">{a.partnershipRuns}<small className="text-[10px] text-white/70"> ({a.partnershipBalls})</small></b>
        </div>
      ) : null}

      {type === 'TARGET' ? (
        <div className="flex items-end justify-between gap-2">
          <div><p className="text-[9px] text-white/60">{state.batting} NEED</p><p className="text-xl font-black text-bug-gold">{a.runsNeeded ?? '—'}<small className="text-[10px] text-white/70"> runs</small></p></div>
          <div className="text-right"><p className="text-[9px] text-white/60">FROM</p><p className="text-sm font-black">{a.ballsLeft} balls</p><p className="text-[9px] text-white/60">REQ {a.requiredRate !== undefined ? a.requiredRate.toFixed(2) : '—'} · PROJ {a.projected}</p></div>
        </div>
      ) : null}

      {type === 'RECENT OVERS' ? (
        <div>
          <p className="mb-1 text-[9px] text-white/60">RUNS PER OVER (LAST 8)</p>
          <div className="flex h-14 items-end gap-1">
            {a.perOver.slice(-8).map((o) => (
              <div key={o.over} className="flex flex-1 flex-col items-center justify-end gap-0.5">
                <b className="text-[7px] text-bug-gold">{o.runs}</b>
                <div className={`w-full ${o.wickets ? 'bg-[#d94f4f]' : 'bg-bug-gold'}`} style={{ height: `${(o.runs / maxOver) * 100}%`, minHeight: 2 }} />
                <small className="text-[6px] text-white/50">{o.over}</small>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {type === 'SCORECARD' ? (
        <div className="flex items-center justify-between gap-2">
          <div><p className="text-base font-black">{state.batting} {state.runs}-{state.wickets}</p><p className="text-[9px] text-white/60">{overs(state.legalBalls)} OVERS · RR {(state.legalBalls ? state.runs / (state.legalBalls / 6) : 0).toFixed(2)}</p></div>
          <div className="text-right text-[9px]"><p>EXTRAS {a.extras.total}</p><p className="text-white/60">wd {a.extras.wides} · nb {a.extras.noballs} · b {a.extras.byes} · lb {a.extras.legbyes}</p><p className="text-white/60">PROJ {a.projected}</p></div>
        </div>
      ) : null}

      {type === 'BATTING CARD' ? (
        <table className="w-full table-fixed text-[9px]">
          <thead><tr className="text-left text-white/50"><th className="w-[46%] font-normal">BATTER</th><th className="w-[14%] text-right font-normal">R</th><th className="w-[13%] text-right font-normal">B</th><th className="w-[27%] text-right font-normal">SR</th></tr></thead>
          <tbody>
            {card.batters.slice(0, rowLimit).map((b) => (
              <tr key={b.name} className="border-t border-white/10">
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
              <tr key={b.name} className="border-t border-white/10">
                <td className="truncate py-0.5">{b.name}{b.bowling ? <span className="text-bug-gold"> *</span> : null}</td>
                <td className="text-right">{b.overs}</td>
                <td className="text-right font-bold">{b.wickets}</td>
                <td className="text-right text-bug-gold">{b.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </div>
  )
}

function PlayerCard({ name, entry, performance, mode }: { name: string; entry?: { player: Player; team: Team }; performance?: MatchPerformance; mode: 'career' | 'match' }) {
  const p = entry?.player
  const s = p?.stats
  const m = performance?.performance
  const initials = (name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  const accent = entry?.team.color || '#e9a928'
  return (
    <div className="absolute inset-x-[3%] bottom-[22%] animate-fade-up">
      <div className="flex items-stretch overflow-hidden border-l-4 bg-[#0b1526]/95 text-white shadow-lg" style={{ borderColor: accent }}>
        <div className="flex w-[12%] min-w-16 shrink-0 items-center justify-center text-[1.6vw] font-black" style={{ backgroundColor: accent }}>{initials}</div>
        <div className="min-w-0 flex-1 p-3">
          <div className="flex items-baseline gap-2">
            <b className="truncate text-[1.4vw] tracking-wide">{name || '—'}</b>
            {p?.jersey ? <span className="text-[0.7vw] text-white/50">#{p.jersey}</span> : null}
            {p?.captain ? <span className="bg-[#e9a928] px-1 text-[0.55vw] font-black text-[#111923]">C</span> : null}
            {p?.keeper ? <span className="bg-[#65c18c] px-1 text-[0.55vw] font-black text-[#111923]">WK</span> : null}
          </div>
          <p className="text-[0.75vw] text-white/60">
            {entry?.team.name ?? ''}{p ? ` · ${p.role}` : ''}{p?.battingStyle ? ` · ${p.battingStyle}` : ''}
            {p?.bowlingStyle && p.bowlingStyle !== 'None' ? ` · ${p.bowlingStyle}` : ''}
          </p>
          {mode === 'match' && m ? (
            <div className="mt-2 grid grid-cols-4 gap-2 border-t border-white/10 pt-2 text-center">
              <CardStat label="RUNS" value={m.batRuns ?? '—'} /><CardStat label="BALLS" value={m.batBalls ?? '—'} />
              <CardStat label="FOURS" value={m.fours ?? '—'} /><CardStat label="SIXES" value={m.sixes ?? '—'} />
              <CardStat label="WKTS" value={m.bowlWickets ?? '—'} /><CardStat label="BOWL BALLS" value={m.bowlBalls ?? '—'} />
              <CardStat label="CONCEDED" value={m.bowlRuns ?? '—'} /><CardStat label="MODE" value="MATCH" />
            </div>
          ) : mode === 'career' && s ? (
            <div className="mt-2 grid grid-cols-4 gap-2 border-t border-white/10 pt-2 text-center">
              <CardStat label="MAT" value={s.matches} /><CardStat label="RUNS" value={s.batRuns} />
              <CardStat label="AVG" value={s.batAvg} /><CardStat label="SR" value={s.batSR} />
              <CardStat label="HS" value={s.highScore} /><CardStat label="100/50" value={`${s.hundreds}/${s.fifties}`} />
              <CardStat label="WKTS" value={s.wickets} /><CardStat label="BEST" value={s.bestBowling} />
            </div>
          ) : (
            <p className="mt-2 text-[0.75vw] text-[#e9a928]">No saved {mode} data for this player.</p>
          )}
        </div>
      </div>
    </div>
  )
}
function CardStat({ label, value }: { label: string; value: number | string }) {
  return <div><div className="text-[0.95vw] font-black text-[#e9a928]">{value}</div><div className="text-[0.5vw] tracking-widest text-white/45">{label}</div></div>
}

function DataGraphic({ state, type }: { state: MatchState; type: string }) {
  const a = analytics(state)
  const card = scorecard(state)
  const maxOver = Math.max(6, ...a.perOver.map((x) => x.runs))
  return (
    <div className="absolute inset-x-[4%] top-[6%] bottom-[22%] flex animate-fade-up flex-col justify-center">
      <div className="border-l-4 border-bug-orange bg-[#0f1a2e]/95 p-[1.2vw] text-white">
        <div className="mb-2 flex items-center gap-2">
          <span className="bg-bug-orange px-2 py-0.5 text-[0.6vw] font-black tracking-widest text-[#111923]">{type}</span>
          <b className="text-[0.8vw] tracking-wide">{state.bowling} v {state.batting}</b>
        </div>

        {type === 'PARTNERSHIP' ? (
          <div className="flex items-end justify-between">
            <div><p className="text-[1.4vw] font-black">{a.partnershipNames[0]} &amp; {a.partnershipNames[1]}</p><p className="text-[0.7vw] text-white/60">CURRENT PARTNERSHIP</p></div>
            <b className="text-[2.2vw] text-bug-gold">{a.partnershipRuns}<small className="text-[1vw] text-white/70"> ({a.partnershipBalls})</small></b>
          </div>
        ) : null}

        {type === 'TARGET' ? (
          <div className="flex items-end justify-between">
            <div><p className="text-[0.7vw] text-white/60">{state.batting} NEED</p><p className="text-[2.2vw] font-black text-bug-gold">{a.runsNeeded ?? '—'}<small className="text-[1vw] text-white/70"> runs</small></p></div>
            <div className="text-right"><p className="text-[0.7vw] text-white/60">FROM</p><p className="text-[1.4vw] font-black">{a.ballsLeft} balls</p><p className="text-[0.7vw] text-white/60">REQ {a.requiredRate !== undefined ? a.requiredRate.toFixed(2) : '—'} · PROJ {a.projected}</p></div>
          </div>
        ) : null}

        {type === 'RECENT OVERS' ? (
          <div>
            <p className="mb-2 text-[0.7vw] text-white/60">RUNS PER OVER (LAST 8)</p>
            <div className="flex h-[6vw] items-end gap-1.5">
              {a.perOver.slice(-8).map((o) => (
                <div key={o.over} className="flex flex-1 flex-col items-center justify-end gap-1">
                  <b className="text-[0.6vw] text-bug-gold">{o.runs}</b>
                  <div className={`w-full ${o.wickets ? 'bg-[#d94f4f]' : 'bg-bug-gold'}`} style={{ height: `${(o.runs / maxOver) * 100}%`, minHeight: 3 }} />
                  <small className="text-[0.55vw] text-white/50">{o.over}</small>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {type === 'SCORECARD' ? (
          <div className="flex items-center justify-between">
            <div><p className="text-[1.8vw] font-black">{state.batting} {state.runs}-{state.wickets}</p><p className="text-[0.7vw] text-white/60">{overs(state.legalBalls)} OVERS · RR {(state.legalBalls ? state.runs / (state.legalBalls / 6) : 0).toFixed(2)}</p></div>
            <div className="text-right text-[0.7vw]"><p>EXTRAS {a.extras.total}</p><p className="text-white/60">wd {a.extras.wides} · nb {a.extras.noballs} · b {a.extras.byes} · lb {a.extras.legbyes}</p><p className="text-white/60">PROJ {a.projected}</p></div>
          </div>
        ) : null}

        {type === 'BATTING CARD' ? (
          <table className="w-full text-[0.75vw]">
            <thead><tr className="text-left text-white/50"><th className="font-normal">BATTER</th><th className="w-[10%] text-right font-normal">R</th><th className="w-[10%] text-right font-normal">B</th><th className="w-[8%] text-right font-normal">4s</th><th className="w-[8%] text-right font-normal">6s</th><th className="w-[14%] text-right font-normal">SR</th></tr></thead>
            <tbody>
              {card.batters.slice(0, 7).map((b) => (
                <tr key={b.name} className="border-t border-white/10">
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
          <table className="w-full text-[0.75vw]">
            <thead><tr className="text-left text-white/50"><th className="font-normal">BOWLER</th><th className="w-[12%] text-right font-normal">O</th><th className="w-[12%] text-right font-normal">R</th><th className="w-[12%] text-right font-normal">W</th><th className="w-[14%] text-right font-normal">ECON</th></tr></thead>
            <tbody>
              {card.bowlers.slice(0, 7).map((b) => (
                <tr key={b.name} className="border-t border-white/10">
                  <td className="py-0.5">{b.name}{b.bowling ? <span className="text-bug-gold"> *</span> : null}</td>
                  <td className="text-right">{b.overs}</td><td className="text-right">{b.runs}</td>
                  <td className="text-right font-bold">{b.wickets}</td>
                  <td className="text-right text-bug-gold">{b.economy.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
  )
}
