'use client'

import { useRef, type ReactNode } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { inningsStatus, overs, resultText, scorecard, type MatchState, type Team } from '@/lib/cricket'
import { prefersReducedMotion } from './broadcast-motion'

gsap.registerPlugin(useGSAP)
type SceneProps = { state: MatchState; homeTeam?: Team; awayTeam?: Team }

function side(props: SceneProps, label: string) {
  const home = label === props.state.home
  const team = home ? props.homeTeam : props.awayTeam
  return {
    name: (team?.name || label).toUpperCase(),
    code: (team?.shortName || label).slice(0, 3).toUpperCase(),
    color: team?.color || (home ? '#e9a928' : '#65a8e8'),
    logo: team?.logoUrl,
  }
}
type Side = ReturnType<typeof side>

function Crest({ team, size = 8 }: { team: Side; size?: number }) {
  return <span className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-white font-condensed font-black text-[#0b1526] shadow-lg" style={{ width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * .34}cqw`, border: `.32cqw solid ${team.color}` }}>
    {team.logo ? <img src={team.logo} alt="" crossOrigin="anonymous" className="size-full object-contain p-[10%]" /> : team.code}
  </span>
}

// The operator's take key remounts this frame. Live deliveries update in place.
export function Studio({ title, detail, footer, children }: { title: string; detail: string; footer: string; children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    if (prefersReducedMotion()) return
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.rail', { scaleX: 0, duration: .32 }, 0)
      .from('.deck', { clipPath: 'inset(49.9% 0 49.9% 0)', duration: .42, ease: 'power3.inOut' }, .12)
      .from('.identity', { yPercent: 14, opacity: 0, duration: .38 }, .32)
      .from('.figures', { yPercent: 28, opacity: 0, stagger: .045, duration: .32 }, .43)
      .from('.strap', { yPercent: -100, duration: .32 }, .59)
  }, { scope })
  return <div ref={scope} role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center text-white tabular-nums">
    <div className="relative w-[78cqw] drop-shadow-xl">
      <div className="rail absolute inset-x-0 top-1/2 h-[.25cqw] bg-bug-gold" />
      <div className="deck relative overflow-hidden rounded-[.55cqw] bg-[#0b1526]">
        <div className="flex h-[3.8cqw] items-center justify-between border-b border-white/15 pr-[2cqw] text-[1.32cqw] font-bold tracking-[.13em] uppercase">
          <span className="flex h-full items-center bg-bug-gold pl-[2cqw] pr-[3.6cqw] text-[#0b1526] [clip-path:polygon(0_0,100%_0,calc(100%-1.6cqw)_100%,0_100%)]">{title}</span>
          <span>{detail}</span>
        </div>
        {children}
        <div className="overflow-hidden"><p className="strap bg-white py-[.74cqw] text-center text-[1.57cqw] leading-tight font-extrabold tracking-[.07em] text-[#0b1526] uppercase">{footer}</p></div>
      </div>
    </div>
  </div>
}

function field(team: Side, reverse = false) {
  const angle = reverse ? 245 : 115
  return { background: `linear-gradient(${angle}deg, color-mix(in srgb, ${team.color} 54%, #0b1526), transparent 78%), repeating-linear-gradient(${angle}deg, transparent 0 5cqw, #ffffff08 5cqw 7cqw)` }
}

export function MatchIntroScene(props: SceneProps) {
  const { state } = props
  const teams = [side(props, state.home), side(props, state.away)]
  return <Studio title="Match intro" detail={`${state.maxOvers} overs per side`} footer={`${side(props, state.batting).name} ${state.legalBalls || state.runs ? 'batting' : 'to bat'} · Innings ${state.innings ?? 1}`}>
    <div className="relative flex">
      {teams.map((team, i) => <div key={i} className="flex h-[20cqw] w-1/2 flex-col items-center justify-center border-b-[.42cqw]" style={{ ...field(team, !!i), borderColor: team.color }}>
        <div className="identity"><Crest team={team} size={9.6} /></div>
        <b className="figures mt-[1.2cqw] max-w-[31cqw] text-center font-condensed leading-none font-black text-balance" style={{ fontSize: `${Math.min(4, Math.max(2, 48/team.name.length))}cqw` }}>{team.name}</b>
      </div>)}
      <div className="absolute inset-y-0 left-1/2 flex -translate-x-1/2 items-center"><b className="identity grid size-[5cqw] -skew-x-12 place-items-center bg-bug-gold font-condensed text-[2.4cqw] text-[#0b1526]">VS</b></div>
    </div>
  </Studio>
}

export function InningsSummaryScene(props: SceneProps) {
  const { state: s } = props
  const team = side(props, s.batting)
  const { batters, bowlers } = scorecard(s)
  const batting = [...batters].sort((a,b) => b.runs-a.runs || a.balls-b.balls).slice(0,3)
  const bowling = [...bowlers].sort((a,b) => b.wickets-a.wickets || a.economy-b.economy).slice(0,3)
  const rate = s.legalBalls ? 6*s.runs/s.legalBalls : 0
  const chase = s.innings === 2 && s.target != null
  const footer = s.result || resultText(s) || (chase ? `${s.batting} need ${Math.max(0, s.target! - s.runs)} from ${Math.max(0, s.maxOvers*6-s.legalBalls)} balls` : inningsStatus(s).complete ? `${s.bowling} need ${s.runs+1} to win` : `${s.bowling} bowling · ${s.maxOvers} overs per side`)
  const columns = [
    { title: 'Batting', units: 'Runs (balls)', rows: batting.map(b => [b.name + (b.batting ? ' *' : ''), b.runs, b.balls]) },
    { title: 'Bowling', units: 'W–R (overs)', rows: bowling.map(b => [b.name, `${b.wickets}–${b.runs}`, b.overs]) },
  ]
  return <Studio title="Innings summary" detail={chase ? `Target ${s.target}` : `Innings ${s.innings ?? 1}`} footer={footer}>
    <div className="flex h-[9cqw] items-center gap-[1.4cqw] px-[2cqw]" style={field(team)}>
      <div className="identity"><Crest team={team} size={6.4} /></div>
      <b className="identity min-w-0 flex-1 truncate font-condensed text-[3.6cqw]">{team.name}</b>
      <b className="identity font-condensed text-[5.2cqw] text-bug-gold">{s.runs}/{s.wickets}</b>
      <b className="identity text-[1.42cqw] leading-snug">{overs(s.legalBalls)} OV<br/>RR {rate.toFixed(2)}</b>
    </div>
    <div className="grid grid-cols-2 divide-x divide-white/20 pb-[1cqw]">
      {columns.map(col => <div key={col.title} className="min-w-0 px-[2cqw]">
        <div className="figures flex justify-between py-[.85cqw] text-[1.2cqw] font-bold tracking-widest text-bug-gold uppercase"><span>{col.title}</span><span>{col.units}</span></div>
        {col.rows.map(([name, score, balls], i) => <div key={i} className="figures flex h-[3.6cqw] items-center justify-between border-t border-white/15 text-[1.72cqw] font-semibold"><span className="truncate">{name}</span><b className="shrink-0">{score} <span className="inline-block w-[4.6cqw] text-right text-[1.42cqw] text-white/75">({balls})</span></b></div>)}
        {!col.rows.length && <p className="text-[1.6cqw]">No figures yet</p>}
      </div>)}
    </div>
  </Studio>
}

export function WinnerScene(props: SceneProps) {
  const { state: s } = props
  const result = s.result || resultText(s)
  const label = [s.home,s.away].find(name => result?.toLowerCase().startsWith(`${name.toLowerCase()} won`))
  const team = label ? side(props,label) : null
  const headline = team?.name || (result ? result.toUpperCase() : 'MATCH IN PROGRESS')
  const innings = s.innings1 ? [s.innings1,s] : [s]
  return <Studio title={team ? 'Match winner' : result ? 'Match result' : 'Match status'} detail={`${s.maxOvers} overs`} footer={team && result ? result : result ? 'Final scores' : 'Result pending'}>
    <div className="identity flex h-[15cqw] items-center justify-center gap-[2cqw]" style={team ? field(team) : undefined}>
      {team && <Crest team={team} size={10} />}
      <b className="max-w-[58cqw] text-center font-condensed leading-none font-black text-balance" style={{ fontSize: `${Math.min(6, Math.max(2.6, 88/headline.length))}cqw` }}>{headline}</b>
    </div>
    <div className="flex divide-x divide-white/20 border-t border-white/20">
      {innings.map((inn,i) => <div key={i} className="figures flex flex-1 items-center justify-center gap-[1.3cqw] py-[1cqw] text-[1.65cqw] font-bold"><span>{side(props,inn.batting).code}</span><b className="text-[2.5cqw] text-bug-gold">{inn.runs}/{inn.wickets}</b><span>({overs(inn.legalBalls)} OV)</span></div>)}
    </div>
  </Studio>
}
