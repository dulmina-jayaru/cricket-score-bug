"use client"

import { useEffect, useState } from "react"
import { IndiaFlag, NewZealandFlag } from "./flags"

type Ball = { label: string; kind: "run" | "boundary" | "six" | "empty" }

const THIS_OVER: Ball[] = [
  { label: "4", kind: "boundary" },
  { label: "6", kind: "six" },
  { label: "4", kind: "boundary" },
  { label: "2", kind: "run" },
  { label: "", kind: "empty" },
  { label: "", kind: "empty" },
]

export function ScoreBug() {
  const [ballsShown, setBallsShown] = useState(0)

  useEffect(() => {
    // reveal balls one-by-one after the bug slides in
    let i = 0
    const start = setTimeout(function tick() {
      i += 1
      setBallsShown(i)
      if (i < THIS_OVER.length) {
        setTimeout(tick, 130)
      }
    }, 850)
    return () => clearTimeout(start)
  }, [])

  return (
    <div className="animate-bug-in w-full font-sans [transform-style:preserve-3d]">
      {/* top gold hairline */}
      <div className="h-[3px] w-full bg-bug-orange" />

      <div className="flex h-16 w-full items-stretch bg-bug-cream text-bug-navy shadow-[0_-6px_20px_rgba(0,0,0,0.35)] sm:h-[74px]">
        {/* India flag */}
        <FlagCell>
          <IndiaFlag className="h-8 w-12 rounded-[2px] shadow sm:h-9 sm:w-[54px]" />
        </FlagCell>

        {/* Batsmen */}
        <div
          className="animate-fade-up flex flex-1 flex-col justify-center gap-[3px] pl-3 pr-4 sm:pl-4"
          style={{ animationDelay: "180ms" }}
        >
          <BatsmanRow name="SAMSON" runs="33" balls="17" />
          <BatsmanRow name="ABHISHEK" runs="47" balls="17" onStrike />
        </div>

        {/* Center match block */}
        <div className="flex flex-col items-center justify-center bg-bug-navy px-3 text-white sm:px-5">
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="font-condensed text-base font-semibold tracking-wide sm:text-lg">
              NZ v <span className="text-bug-gold">IND</span>
            </span>

            {/* magenta score with shine */}
            <span className="relative inline-flex items-center overflow-hidden rounded-[3px] bg-bug-magenta px-2 py-[2px] font-condensed text-xl font-bold leading-none text-white shadow-md sm:text-2xl">
              88-0
              <span className="animate-shine pointer-events-none absolute inset-y-0 -left-6 w-6 bg-white/40 blur-[2px]" />
            </span>

            <span className="rounded-[3px] bg-white/15 px-[6px] py-[2px] font-condensed text-xs font-bold text-bug-gold ring-1 ring-white/20 sm:text-sm">
              P
            </span>

            <span className="font-condensed text-sm font-medium text-white/90 sm:text-base">
              5.4 <span className="text-white/60">OVERS</span>
            </span>
          </div>

          <div className="mt-[2px] font-condensed text-[11px] font-medium tracking-[0.14em] text-white/70 sm:text-xs">
            RUN RATE <span className="text-white">15.53</span>
          </div>
        </div>

        {/* Bowler + this over */}
        <div
          className="animate-fade-up flex flex-1 flex-col justify-center gap-1 pl-4 pr-3"
          style={{ animationDelay: "260ms" }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-condensed text-lg font-bold tracking-wide sm:text-xl">DUFFY</span>
            <span className="flex items-baseline gap-2">
              <span className="font-condensed text-lg font-bold text-bug-gold sm:text-xl">0-31</span>
              <span className="font-condensed text-sm text-bug-navy/55">1.4</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 font-condensed text-[10px] font-semibold uppercase tracking-wider text-bug-navy/50">
              This over
            </span>
            {THIS_OVER.map((b, i) => (
              <BallDot key={i} ball={b} shown={i < ballsShown} delay={i * 40} />
            ))}
          </div>
        </div>

        {/* NZ flag */}
        <FlagCell>
          <NewZealandFlag className="h-8 w-12 rounded-[2px] shadow sm:h-9 sm:w-[54px]" />
        </FlagCell>
      </div>

      {/* bottom gold hairline */}
      <div className="h-[3px] w-full bg-bug-orange" />
    </div>
  )
}

function FlagCell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center bg-white px-2 shadow-[inset_-1px_0_0_rgba(0,0,0,0.08)] sm:px-3">
      {children}
    </div>
  )
}

function BatsmanRow({
  name,
  runs,
  balls,
  onStrike,
}: {
  name: string
  runs: string
  balls: string
  onStrike?: boolean
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex w-3 justify-center">
        {onStrike && <BatIcon className="h-3 w-3 text-bug-navy [animation:strike-pulse_1.6s_ease-in-out_infinite]" />}
      </span>
      <span className="min-w-[86px] font-condensed text-base font-bold uppercase leading-none tracking-wide sm:min-w-[104px] sm:text-lg">
        {name}
      </span>
      <span className="ml-auto font-condensed text-base font-bold text-bug-gold sm:text-lg">{runs}</span>
      <span className="w-6 text-right font-condensed text-xs font-medium text-bug-navy/50">{balls}</span>
    </div>
  )
}

function BallDot({ ball, shown, delay }: { ball: Ball; shown: boolean; delay: number }) {
  const styles: Record<Ball["kind"], string> = {
    run: "bg-bug-navy text-white",
    boundary: "bg-[#1f7a3d] text-white",
    six: "bg-bug-magenta text-white",
    empty: "bg-transparent text-bug-navy/40 ring-1 ring-bug-navy/25",
  }
  return (
    <span
      className={`flex h-5 w-5 items-center justify-center rounded-full font-condensed text-[11px] font-bold shadow-sm transition-all ${styles[ball.kind]} ${
        shown ? "animate-pop" : "scale-0 opacity-0"
      }`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {ball.label}
    </span>
  )
}

function BatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M15.5 3.2a2.4 2.4 0 0 1 3.4 3.4l-6.1 6.1-3.4-3.4 6.1-6.1Z" />
      <path d="M10.2 10.6l3.2 3.2-6 6a2 2 0 0 1-2.9 0l-.3-.3a2 2 0 0 1 0-2.9l6-6Z" />
    </svg>
  )
}
