'use client'

import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { IndiaFlag, NewZealandFlag } from './flags'
import type { MatchState } from '@/lib/cricket'
import { overs, runRate } from '@/lib/cricket'

gsap.registerPlugin(useGSAP)

function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function ScoreBug({ state }: { state: MatchState }) {
  const currentOver = state.deliveries.slice(-6)
  const scope = useRef<HTMLDivElement>(null)
  const lastBallId = currentOver.at(-1)?.id

  useLayoutEffect(() => {
    const bug = scope.current
    const monitor = bug?.parentElement
    if (!bug || !monitor) return

    const fit = (width: number) => {
      bug.style.transform = `scale(${width / bug.offsetWidth})`
    }
    fit(monitor.clientWidth)
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width))
    observer.observe(monitor)
    return () => observer.disconnect()
  }, [])

  // Build-in: orange rails draw across, then segments rise in left to right.
  useGSAP(() => {
    if (reduced()) return
    const q = gsap.utils.selector(scope)
    gsap.timeline()
      .fromTo(q('[data-bug="rail"]'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.6, ease: 'expo.inOut' }, 0)
      .fromTo(q('[data-bug="seg"]'), { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.5)', stagger: 0.06 }, 0.2)
  }, { scope })

  // Score change: the score pill punches up with an elastic settle and a flash.
  useGSAP(() => {
    if (reduced()) return
    const q = gsap.utils.selector(scope)
    gsap.timeline()
      .fromTo(q('[data-bug="score"]'), { scale: 1.3 }, { scale: 1, duration: 0.8, ease: 'elastic.out(1, 0.45)' }, 0)
      .fromTo(q('[data-bug="flash"]'), { autoAlpha: 0.85, xPercent: -100 }, { autoAlpha: 0, xPercent: 100, duration: 0.6, ease: 'power2.out' }, 0)
  }, { scope, dependencies: [state.runs, state.wickets] })

  // Newest ball in the over pops in.
  useGSAP(() => {
    if (reduced() || !lastBallId) return
    gsap.fromTo(gsap.utils.selector(scope)('[data-bug="ball"]:last-child'), { scale: 0, rotate: -90 }, { scale: 1, rotate: 0, duration: 0.55, ease: 'back.out(2.4)' })
  }, { scope, dependencies: [lastBallId] })

  return <div ref={scope} data-scorebug className="absolute left-0 z-20 select-none overflow-hidden font-condensed" style={{ bottom: '4%', width: 880, transformOrigin: 'bottom left', transform: 'scale(0)' }}>
    <div data-bug="rail" className="h-0.5 bg-bug-orange" />
    <div className="flex h-[62px] w-full items-stretch">
      <div data-bug="seg" className="flex"><FlagBox>{state.batting === 'IND' ? <IndiaFlag className="h-8 w-12" /> : <NewZealandFlag className="h-8 w-12" />}</FlagBox><Bolt left="white" right="navy" /></div>
      <section data-bug="seg" className="flex min-w-0 flex-1 flex-col justify-center gap-1 bg-bug-navy px-3 text-white">
        <Batter name={state.nonStriker} runs={state.nonStrikerRuns} balls={state.nonStrikerBalls} />
        <Batter name={state.striker} runs={state.strikerRuns} balls={state.strikerBalls} strike />
      </section>
      <div data-bug="seg" className="flex min-w-0 flex-[1.15]"><Bolt left="navy" right="cream" />
      <section className="flex min-w-0 flex-1 flex-col items-center justify-center bg-bug-cream px-2 text-bug-navy">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-sm font-bold"><span>{state.bowling} v <strong>{state.batting}</strong></span><span data-bug="score" className="relative inline-flex overflow-hidden rounded-sm text-white"><b className="bg-bug-magenta px-2 py-0.5 text-xl leading-none tabular-nums">{state.runs}-{state.wickets}</b><b className="flex items-center bg-bug-gold px-1.5">P</b><span data-bug="flash" aria-hidden className="invisible absolute inset-0 bg-gradient-to-r from-transparent via-white/80 to-transparent" /></span><span>{overs(state.legalBalls)} <small>OVERS</small></span></div>
        <strong className="text-xs">RUN RATE {runRate(state)}</strong>
      </section><Bolt left="navy" right="cream" flip /></div>
      <section data-bug="seg" className="flex min-w-0 flex-1 flex-col justify-center gap-1 bg-bug-navy px-3 text-white">
        <div className="flex justify-between text-base"><b>{state.bowler}</b><b className="text-bug-gold">{state.bowlerWickets}-{state.bowlerRuns} <small>{overs(state.bowlerBalls)}</small></b></div>
        <div className="flex gap-1">{currentOver.map(d => <span key={d.id} data-bug="ball" className={`flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${d.label==='6'?'bg-bug-magenta':'bg-cyan-400 text-bug-navy'}`}>{d.label}</span>)}</div>
      </section>
      <div data-bug="seg" className="flex"><Bolt left="white" right="navy" flip />
      <FlagBox>{state.bowling === 'NZ' ? <NewZealandFlag className="h-8 w-12" /> : <IndiaFlag className="h-8 w-12" />}</FlagBox></div>
    </div><div data-bug="rail" className="h-0.5 bg-bug-orange" />
  </div>
}
function FlagBox({children}:{children:React.ReactNode}) { return <div className="flex w-16 shrink-0 items-center justify-center overflow-hidden bg-white">{children}</div> }
function Batter({name,runs,balls,strike}:{name:string;runs:number;balls:number;strike?:boolean}) { return <div className="flex min-w-0 items-center gap-1.5 leading-none"><span className="w-2 shrink-0 text-bug-gold">{strike?'◆':''}</span><b className="min-w-0 flex-1 truncate text-base">{name}</b><b>{runs}</b><span className="text-[10px] text-white/60">{balls}</span></div> }
function Bolt({left,right,flip}:{left:'white'|'navy';right:'navy'|'cream';flip?:boolean}) { const c={white:'#fff',navy:'#16233f',cream:'#f4f0e8'}; return <div className="w-4 shrink-0" style={{backgroundColor:c[right],transform:flip?'scaleX(-1)':undefined}} aria-hidden><svg viewBox="0 0 18 100" preserveAspectRatio="none" className="h-full w-full"><polygon points="0,0 12,0 7,25 15,50 7,75 12,100 0,100" fill={c[left]}/><polygon points="12,0 16,0 11,25 18,50 11,75 16,100 12,100 8,75 15,50 8,25" fill="#f5a623"/></svg></div> }
