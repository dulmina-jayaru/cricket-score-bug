'use client'

import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { overs, resultText, scorecard, type MatchState, type Team } from '@/lib/cricket'
import { EASE, countUp, prefersReducedMotion } from './broadcast-motion'

gsap.registerPlugin(useGSAP)

type SceneProps = { state: MatchState; homeTeam?: Team; awayTeam?: Team }

type SceneTools = {
  tl: gsap.core.Timeline
  root: HTMLDivElement
  q: (selector: string) => HTMLElement[]
  add: (selector: string, from: gsap.TweenVars, to: gsap.TweenVars, position: gsap.Position) => void
  loop: (selector: string, vars: gsap.TweenVars, delay: number) => void
}

// Full-frame packages (intro / summary / winner) are native DOM so type
// stays pixel-sharp. Each scene choreographs overlapping layers on one GSAP
// timeline, then settles into a "living" hold (slow drift, breathing glow)
// instead of freezing, and stays on air until the operator clears it.
function useScene(build: (tools: SceneTools) => void, deps: unknown[]) {
  const scope = useRef<HTMLDivElement>(null)
  useGSAP(() => {
    const root = scope.current
    if (!root) return
    if (prefersReducedMotion()) {
      gsap.fromTo(root, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35 })
      return
    }
    gsap.set(root, { autoAlpha: 1 })
    const q = (selector: string) => gsap.utils.toArray<HTMLElement>(selector, root)
    const tl = gsap.timeline()
    build({
      tl, root, q,
      add: (selector, from, to, position) => {
        const targets = q(selector)
        if (targets.length) tl.fromTo(targets, from, to, position)
      },
      loop: (selector, vars, delay) => {
        const targets = q(selector)
        if (targets.length) gsap.to(targets, { ...vars, delay, yoyo: true, repeat: -1, ease: vars.ease ?? EASE.soft })
      },
    })
  }, { scope, dependencies: deps })
  return scope
}

function Chars({ text, className }: { text: string; className: string }) {
  return (
    <>
      {Array.from(text).map((ch, i) => (
        <span key={`${ch}-${i}`} className={`inline-block will-change-transform ${className}`}>{ch === ' ' ? '\u00A0' : ch}</span>
      ))}
    </>
  )
}

function teamInfo(label: string, team: Team | undefined, fallback: string) {
  return {
    name: (team?.name || label).toUpperCase(),
    code: (team?.shortName || label).slice(0, 3).toUpperCase(),
    color: team?.color || fallback,
    logo: team?.logoUrl,
  }
}
type TeamInfo = ReturnType<typeof teamInfo>

function TeamBadge({ team, className }: { team: TeamInfo; className: string }) {
  return (
    <span className={`flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-full border-[0.3cqw] border-white/90 bg-[#0b1526] shadow-[0_0.6cqw_1.6cqw_rgba(0,0,0,0.6)] ${className}`} style={{ backgroundColor: team.logo ? '#ffffff' : team.color }}>
      {team.logo
        ? <img src={team.logo} alt="" className="h-full w-full object-contain p-[12%]" crossOrigin="anonymous" />
        : <b className="font-condensed text-[2.2cqw] font-black text-white">{team.code}</b>}
    </span>
  )
}

// Region above the scorebug so full-frame packages never cover it.
const SCENE_REGION = 'invisible pointer-events-none absolute inset-x-[4%] top-[6%] bottom-[27%] flex flex-col items-center justify-center overflow-hidden'

function Streaks({ accent }: { accent: string }) {
  return (
    <>
      <span aria-hidden className="sc-streak absolute left-0 top-[30%] h-[0.9cqw] w-full -skew-x-[30deg]" style={{ background: `linear-gradient(90deg, transparent, ${accent}, #ffffff, ${accent}, transparent)` }} />
      <span aria-hidden className="sc-streak absolute left-0 top-[72%] h-[0.3cqw] w-full -skew-x-[30deg] bg-white/80" />
    </>
  )
}

// ------------------------------------------------------------------ INTRO

export function MatchIntroScene({ state, homeTeam, awayTeam }: SceneProps) {
  const home = teamInfo(state.home, homeTeam, '#e9a928')
  const away = teamInfo(state.away, awayTeam, '#65a8e8')

  const scope = useScene(({ add, loop }) => {
    add('.sc-streak', { xPercent: -130, scaleX: 0.4 }, { xPercent: 130, scaleX: 1.3, duration: 0.75, ease: EASE.whip, stagger: 0.08 }, 0)
    add('.sc-header', { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: EASE.whip }, 0.12)
    add('.sc-header-item', { y: 14, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out', stagger: 0.07 }, 0.38)
    add('.sc-home', { xPercent: -150, skewX: -20, autoAlpha: 0 }, { xPercent: 0, skewX: 0, autoAlpha: 1, duration: 0.9, ease: EASE.land }, 0.24)
    add('.sc-away', { xPercent: 150, skewX: 20, autoAlpha: 0 }, { xPercent: 0, skewX: 0, autoAlpha: 1, duration: 0.9, ease: EASE.land }, 0.3)
    add('.sc-plate-shadow', { autoAlpha: 0, x: 0, y: 0 }, { autoAlpha: 1, x: 8, y: 8, duration: 0.7, ease: EASE.land }, 0.6)
    add('.sc-edge', { scaleY: 0 }, { scaleY: 1, duration: 0.5, ease: EASE.settle, stagger: 0.06 }, 0.55)
    add('.sc-logo', { scale: 0, rotate: -140 }, { scale: 1, rotate: 0, duration: 0.85, ease: EASE.pop, stagger: 0.1 }, 0.58)
    add('.sc-name-char', { yPercent: 115, rotateX: -80, autoAlpha: 0 }, { yPercent: 0, rotateX: 0, autoAlpha: 1, duration: 0.65, ease: EASE.settle, stagger: 0.022 }, 0.66)
    add('.sc-vs', { scale: 3.2, rotate: -30, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.7, ease: 'back.out(2.6)' }, 0.82)
    add('.sc-vs-ring', { scale: 0.2, autoAlpha: 0.9 }, { scale: 2.6, autoAlpha: 0, duration: 1, ease: 'power2.out' }, 0.9)
    add('.sc-footer', { autoAlpha: 0, y: 10, letterSpacing: '0.9em' }, { autoAlpha: 1, y: 0, letterSpacing: '0.32em', duration: 0.9, ease: 'power3.out' }, 1.05)

    loop('.sc-home', { y: -5, duration: 2.4 }, 1.8)
    loop('.sc-away', { y: 5, duration: 2.4 }, 1.8)
    loop('.sc-vs', { scale: 1.08, duration: 1.1 }, 1.6)
    loop('.sc-glow', { autoAlpha: 0.45, duration: 1.8 }, 1.4)
  }, [home.name, away.name, state.maxOvers])

  return (
    <div ref={scope} className={SCENE_REGION} role="status" aria-label={`Match intro: ${home.name} versus ${away.name}`}>
      <Streaks accent={home.color} />
      <span aria-hidden className="sc-glow absolute left-1/2 top-1/2 h-[30cqw] w-[70cqw] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(closest-side, ${home.color}40, ${away.color}22, transparent)` }} />

      <div aria-hidden className="relative flex w-full max-w-[86cqw] flex-col items-center gap-[1.6cqw]">
        <div className="sc-header flex items-center gap-[1cqw] bg-[#0b1526]/95 px-[1.6cqw] py-[0.5cqw] shadow-[0_0.6cqw_1.6cqw_rgba(0,0,0,0.5)]">
          <span className="sc-header-item flex items-center gap-[0.5cqw] bg-[#d94f4f] px-[0.7cqw] py-[0.15cqw] text-[1cqw] font-black tracking-[0.25em] text-white">
            <span className="h-[0.55cqw] w-[0.55cqw] rounded-full bg-white" />LIVE
          </span>
          <b className="sc-header-item font-condensed text-[1.8cqw] font-black tracking-[0.2em] text-white">MATCH NIGHT</b>
          <span className="sc-header-item text-[1.05cqw] font-bold tracking-[0.25em] text-bug-gold">{state.maxOvers} OVERS</span>
        </div>

        <div className="flex w-full items-center justify-center gap-[2.2cqw]">
          <IntroPlate team={home} side="home" />
          <div className="relative flex h-[7cqw] w-[7cqw] shrink-0 items-center justify-center">
            <span className="sc-vs-ring absolute inset-0 rounded-full border-[0.35cqw] border-bug-gold" />
            <b className="sc-vs flex h-full w-full items-center justify-center rounded-full bg-bug-gold font-condensed text-[3.2cqw] font-black text-[#0b1526] shadow-[0_0.6cqw_1.8cqw_rgba(0,0,0,0.55)]">VS</b>
          </div>
          <IntroPlate team={away} side="away" />
        </div>

        <p className="sc-footer bg-black/45 px-[1.2cqw] py-[0.35cqw] text-[1.15cqw] font-bold uppercase text-white">
          {state.batting} to bat · Innings {state.innings ?? 1}
        </p>
      </div>
    </div>
  )
}

function IntroPlate({ team, side }: { team: TeamInfo; side: 'home' | 'away' }) {
  const away = side === 'away'
  return (
    <div className={`sc-${side} relative flex min-w-0 flex-1 ${away ? 'flex-row-reverse' : ''} items-center gap-[1.2cqw]`}>
      <span className="sc-plate-shadow absolute inset-0 bg-black/50" />
      <div className={`relative flex min-w-0 flex-1 ${away ? 'flex-row-reverse text-right' : ''} items-center gap-[1.2cqw] bg-[#0b1526]/95 px-[1.4cqw] py-[1.1cqw]`}>
        <span className={`sc-edge absolute inset-y-0 ${away ? 'right-0' : 'left-0'} w-[0.55cqw]`} style={{ backgroundColor: team.color }} />
        <TeamBadge team={team} className="sc-logo h-[6.4cqw] w-[6.4cqw]" />
        <div className="min-w-0 overflow-hidden" style={{ perspective: '600px' }}>
          <p className="truncate font-condensed text-[3.6cqw] font-black leading-none tracking-[0.03em] text-white"><Chars text={team.name} className="sc-name-char" /></p>
          <p className="mt-[0.4cqw] text-[1cqw] font-bold tracking-[0.3em]" style={{ color: team.color }}>{away ? 'AWAY' : 'HOME'} · {team.code}</p>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------- INNINGS SUMMARY

export function InningsSummaryScene({ state, homeTeam, awayTeam }: SceneProps) {
  const battingIsHome = state.batting === state.home
  const batting = teamInfo(state.batting, battingIsHome ? homeTeam : awayTeam, '#e9a928')
  const card = scorecard(state)
  const topBatters = [...card.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls).slice(0, 3)
  const topBowlers = [...card.bowlers].sort((a, b) => b.wickets - a.wickets || a.economy - b.economy).slice(0, 3)
  const runRate = state.legalBalls ? state.runs / (state.legalBalls / 6) : 0
  const chasing = (state.innings ?? 1) === 2 && state.target !== undefined

  const scope = useScene(({ tl, root, add, loop }) => {
    add('.sc-streak', { xPercent: -130, scaleX: 0.4 }, { xPercent: 130, scaleX: 1.3, duration: 0.7, ease: EASE.whip, stagger: 0.08 }, 0)
    add('.sc-panel', { clipPath: 'inset(0% 100% 0% 0%)', x: -40 }, { clipPath: 'inset(0% 0% 0% 0%)', x: 0, duration: 0.8, ease: EASE.whip }, 0.1)
    add('.sc-panel', { boxShadow: '0 0 0 rgba(0,0,0,0)' }, { boxShadow: '0 1.4cqw 3.2cqw rgba(0,0,0,0.6), 0 0.3cqw 0.8cqw rgba(0,0,0,0.45)', duration: 0.9, ease: EASE.land }, 0.3)
    add('.sc-edge', { scaleY: 0 }, { scaleY: 1, duration: 0.55, ease: EASE.settle }, 0.2)
    add('.sc-tag', { xPercent: -110, autoAlpha: 0 }, { xPercent: 0, autoAlpha: 1, duration: 0.55, ease: EASE.land }, 0.38)
    add('.sc-logo', { scale: 0, rotate: -120 }, { scale: 1, rotate: 0, duration: 0.8, ease: EASE.pop }, 0.45)
    add('.sc-team-char', { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.55, ease: EASE.settle, stagger: 0.02 }, 0.5)
    add('.sc-score', { scale: 0.4, autoAlpha: 0, transformOrigin: '100% 50%' }, { scale: 1, autoAlpha: 1, duration: 0.75, ease: EASE.pop }, 0.6)
    add('.sc-meta', { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: 'power3.out', stagger: 0.06 }, 0.78)
    add('.sc-divider', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: EASE.land }, 0.85)
    add('.sc-col-title', { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.45, ease: 'power3.out', stagger: 0.08 }, 0.95)
    add('.sc-row-l', { x: -30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', stagger: 0.07 }, 1.02)
    add('.sc-row-r', { x: 30, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.55, ease: 'power3.out', stagger: 0.07 }, 1.08)
    add('.sc-footer', { autoAlpha: 0, y: 10, letterSpacing: '0.8em' }, { autoAlpha: 1, y: 0, letterSpacing: '0.28em', duration: 0.85, ease: 'power3.out' }, 1.3)
    countUp(tl, root, 0.62)

    loop('.sc-panel', { y: -4, duration: 2.6 }, 2)
    loop('.sc-sheen', { xPercent: 260, duration: 3.2, ease: 'power1.inOut', yoyo: false, repeatDelay: 2.4 }, 1.6)
  }, [state.batting, state.runs, state.wickets, state.legalBalls])

  return (
    <div ref={scope} className={SCENE_REGION} role="status" aria-label={`Innings summary: ${batting.name} ${state.runs} for ${state.wickets}`}>
      <Streaks accent={batting.color} />
      <div aria-hidden className="sc-panel relative w-[72cqw] overflow-hidden bg-[#0b1526]/95 text-white">
        <span className="sc-sheen absolute inset-y-0 -left-1/3 w-1/4 -skew-x-[20deg] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <span className="sc-edge absolute inset-y-0 left-0 w-[0.55cqw] origin-top" style={{ backgroundColor: batting.color }} />

        <div className="flex items-center gap-[1.4cqw] px-[2cqw] pb-[1cqw] pt-[1.2cqw]">
          <TeamBadge team={batting} className="sc-logo h-[5.4cqw] w-[5.4cqw]" />
          <div className="min-w-0 flex-1 overflow-hidden">
            <span className="sc-tag inline-block bg-bug-gold px-[0.7cqw] py-[0.15cqw] text-[0.95cqw] font-black tracking-[0.3em] text-[#0b1526]">
              {chasing ? 'CHASE SUMMARY' : 'INNINGS SUMMARY'}
            </span>
            <p className="mt-[0.4cqw] truncate font-condensed text-[3cqw] font-black leading-none tracking-[0.03em]"><Chars text={batting.name} className="sc-team-char" /></p>
          </div>
          <div className="text-right">
            <p className="sc-score font-condensed text-[5.2cqw] font-black leading-none tabular-nums text-bug-gold [text-shadow:0_0.3cqw_0_rgba(0,0,0,0.45)]">
              <span data-count={state.runs}>{state.runs}</span>-<span data-count={state.wickets}>{state.wickets}</span>
            </p>
            <p className="sc-meta mt-[0.3cqw] text-[1.05cqw] font-bold tracking-[0.2em] text-white/70">{overs(state.legalBalls)} OVERS · RR {runRate.toFixed(2)}</p>
          </div>
        </div>

        <span className="sc-divider mx-[2cqw] block h-[0.18cqw] origin-left" style={{ backgroundColor: batting.color }} />

        <div className="grid grid-cols-2 gap-[2.4cqw] px-[2cqw] pb-[1.2cqw] pt-[0.9cqw]">
          <div>
            <p className="sc-col-title mb-[0.4cqw] text-[0.9cqw] font-black tracking-[0.3em] text-white/50">TOP BATTERS</p>
            {topBatters.length ? topBatters.map((b) => (
              <div key={b.name} className="sc-row-l flex items-baseline justify-between gap-[1cqw] border-t border-white/10 py-[0.4cqw]">
                <span className="truncate text-[1.35cqw] font-bold">{b.name}{b.batting ? <span className="text-bug-gold"> *</span> : null}</span>
                <span className="shrink-0 tabular-nums"><b className="text-[1.5cqw] text-bug-gold">{b.runs}</b><small className="text-[1cqw] text-white/60"> ({b.balls})</small></span>
              </div>
            )) : <p className="sc-row-l text-[1.1cqw] text-white/50">No batting yet</p>}
          </div>
          <div>
            <p className="sc-col-title mb-[0.4cqw] text-[0.9cqw] font-black tracking-[0.3em] text-white/50">TOP BOWLERS</p>
            {topBowlers.length ? topBowlers.map((b) => (
              <div key={b.name} className="sc-row-r flex items-baseline justify-between gap-[1cqw] border-t border-white/10 py-[0.4cqw]">
                <span className="truncate text-[1.35cqw] font-bold">{b.name}</span>
                <span className="shrink-0 tabular-nums"><b className="text-[1.5cqw] text-bug-gold">{b.wickets}-{b.runs}</b><small className="text-[1cqw] text-white/60"> ({b.overs})</small></span>
              </div>
            )) : <p className="sc-row-r text-[1.1cqw] text-white/50">No bowling yet</p>}
          </div>
        </div>

        <p className="sc-footer bg-black/35 px-[2cqw] py-[0.5cqw] text-center text-[1.05cqw] font-bold uppercase text-white/85">
          {chasing ? `Target ${state.target} · ${state.bowling} bowling` : `${state.bowling} need ${state.runs + 1} to win`}
        </p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ WINNER

const SPARK_COUNT = 18

export function WinnerScene({ state, homeTeam, awayTeam }: SceneProps) {
  const result = state.result ?? resultText(state) ?? `${state.batting} ${state.runs}-${state.wickets} (${overs(state.legalBalls)})`
  const tied = /tied/i.test(result)
  const homeWon = result.toUpperCase().startsWith(state.home.toUpperCase())
  const awayWon = result.toUpperCase().startsWith(state.away.toUpperCase())
  const winnerTeam = homeWon
    ? teamInfo(state.home, homeTeam, '#e9a928')
    : awayWon
      ? teamInfo(state.away, awayTeam, '#65a8e8')
      : teamInfo(state.batting, state.batting === state.home ? homeTeam : awayTeam, '#e9a928')
  const headline = tied ? 'MATCH TIED' : winnerTeam.name

  const scope = useScene(({ tl, root, q, add, loop }) => {
    add('.sc-streak', { xPercent: -130, scaleX: 0.4 }, { xPercent: 130, scaleX: 1.3, duration: 0.7, ease: EASE.whip, stagger: 0.08 }, 0)
    add('.sc-flash', { autoAlpha: 0 }, { autoAlpha: 0.85, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.35)
    add('.sc-rays', { scale: 0.3, autoAlpha: 0, rotate: -40 }, { scale: 1, autoAlpha: 0.55, rotate: 0, duration: 1.2, ease: EASE.land }, 0.35)
    add('.sc-tag', { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: EASE.whip }, 0.2)
    add('.sc-logo', { scale: 0, rotate: -200, y: 30 }, { scale: 1, rotate: 0, y: 0, duration: 1, ease: 'back.out(1.9)' }, 0.42)
    add('.sc-plate', { scaleX: 0, skewX: -26 }, { scaleX: 1, skewX: -10, duration: 0.6, ease: EASE.land }, 0.5)
    add('.sc-plate-shadow', { autoAlpha: 0, x: 0, y: 0 }, { autoAlpha: 1, x: 10, y: 10, duration: 0.6, ease: EASE.land }, 0.62)
    add('.sc-win-char', { yPercent: 120, rotateX: -85, scale: 0.6, autoAlpha: 0 }, { yPercent: 0, rotateX: 0, scale: 1, autoAlpha: 1, duration: 0.8, ease: EASE.pop, stagger: 0.035 }, 0.6)
    add('.sc-rule', { scaleX: 0 }, { scaleX: 1, duration: 0.65, ease: EASE.land }, 0.95)
    add('.sc-result', { autoAlpha: 0, y: 14, letterSpacing: '0.7em' }, { autoAlpha: 1, y: 0, letterSpacing: '0.2em', duration: 0.9, ease: 'power3.out' }, 1.02)
    add('.sc-meta', { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.07 }, 1.2)

    // Gold sparks burst from behind the badge, then fall away under gravity.
    const width = root.clientWidth
    q('.sc-spark').forEach((el, i) => {
      const angle = (i / SPARK_COUNT) * Math.PI * 2 + gsap.utils.random(-0.2, 0.2)
      const dist = width * gsap.utils.random(0.14, 0.32)
      tl.fromTo(el,
        { x: 0, y: 0, scale: 0, autoAlpha: 1, rotate: 0 },
        { x: Math.cos(angle) * dist, y: Math.sin(angle) * dist * 0.55, scale: gsap.utils.random(0.6, 1.3), rotate: gsap.utils.random(-180, 180), duration: 0.9, ease: 'expo.out' }, 0.55)
        .to(el, { y: `+=${width * 0.06}`, autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, 1.35 + i * 0.01)
    })

    loop('.sc-rays', { rotate: 25, duration: 6, ease: 'sine.inOut' }, 1.6)
    loop('.sc-logo', { y: -6, duration: 1.8 }, 1.5)
    loop('.sc-glow', { autoAlpha: 0.5, scale: 1.08, duration: 1.6 }, 1.4)
  }, [headline, result])

  return (
    <div ref={scope} className={SCENE_REGION} role="status" aria-label={tied ? `Match tied. ${result}` : `Match winner ${winnerTeam.name}. ${result}`}>
      <span aria-hidden className="sc-flash absolute inset-0 bg-white opacity-0" />
      <Streaks accent={winnerTeam.color} />
      <span aria-hidden className="sc-rays absolute left-1/2 top-1/2 h-[80cqw] w-[80cqw] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0" style={{ background: `repeating-conic-gradient(from 0deg, ${winnerTeam.color}33 0deg 6deg, transparent 6deg 18deg)`, maskImage: 'radial-gradient(closest-side, #000 20%, transparent 75%)', WebkitMaskImage: 'radial-gradient(closest-side, #000 20%, transparent 75%)' }} />
      <span aria-hidden className="sc-glow absolute left-1/2 top-1/2 h-[26cqw] w-[56cqw] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `radial-gradient(closest-side, ${winnerTeam.color}66, transparent)` }} />

      <div aria-hidden className="relative flex flex-col items-center gap-[1cqw]">
        <div className="pointer-events-none absolute left-1/2 top-[3cqw]">
          {Array.from({ length: SPARK_COUNT }, (_, i) => (
            <span key={i} className={`sc-spark absolute h-[0.7cqw] w-[0.7cqw] opacity-0 ${i % 3 === 0 ? 'rounded-full bg-white' : 'rotate-45 bg-bug-gold'}`} />
          ))}
        </div>

        <span className="sc-tag bg-bug-gold px-[1.2cqw] py-[0.25cqw] text-[1.1cqw] font-black tracking-[0.4em] text-[#0b1526] shadow-[0_0.5cqw_1.4cqw_rgba(0,0,0,0.5)]">
          {tied ? 'FULL TIME' : 'MATCH WINNER'}
        </span>

        {!tied ? <TeamBadge team={winnerTeam} className="sc-logo h-[7.5cqw] w-[7.5cqw]" /> : null}

        <div className="relative px-[3cqw]">
          <span className="sc-plate-shadow absolute inset-[-0.5cqw_0] bg-black/55" style={{ transform: 'skewX(-10deg)' }} />
          <span className="sc-plate absolute inset-[-0.5cqw_0] origin-left border-l-[0.5cqw] bg-[#0a1422]/92" style={{ borderColor: winnerTeam.color }} />
          <b className="relative block font-condensed text-[6.4cqw] font-black uppercase leading-[0.95] tracking-[0.04em] [text-shadow:0_0.35cqw_0_rgba(0,0,0,0.45)]" style={{ color: tied ? '#ffffff' : winnerTeam.color, perspective: '700px' }}>
            <Chars text={headline} className="sc-win-char" />
          </b>
        </div>

        <span className="sc-rule block h-[0.3cqw] w-[20cqw] origin-center bg-bug-gold shadow-[0_0_1.2cqw_rgba(233,169,40,0.8)]" />
        <p className="sc-result bg-black/45 px-[1.2cqw] py-[0.35cqw] text-[1.5cqw] font-bold uppercase text-white">{result}</p>

        {state.innings1 ? (
          <div className="flex gap-[1.2cqw] text-[1.05cqw] font-bold tracking-[0.15em] text-white/80">
            <span className="sc-meta bg-[#0b1526]/85 px-[0.9cqw] py-[0.25cqw]">{state.innings1.batting} {state.innings1.runs}-{state.innings1.wickets} ({overs(state.innings1.legalBalls)})</span>
            <span className="sc-meta bg-[#0b1526]/85 px-[0.9cqw] py-[0.25cqw]">{state.batting} {state.runs}-{state.wickets} ({overs(state.legalBalls)})</span>
          </div>
        ) : null}
      </div>
    </div>
  )
}
