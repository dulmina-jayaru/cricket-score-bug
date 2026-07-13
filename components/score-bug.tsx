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
    <div className="animate-bug-in w-full select-none font-condensed [transform-style:preserve-3d]">
      {/* top gold hairline */}
      <div className="h-[3px] w-full bg-bug-orange" />

      <div className="flex h-16 w-full items-stretch shadow-[0_-6px_20px_rgba(0,0,0,0.35)] sm:h-[70px]">
        {/* India flag */}
        <FlagCell>
          <IndiaFlag className="h-8 w-12 rounded-[2px] shadow sm:h-9 sm:w-[54px]" />
        </FlagCell>

        {/* Batsmen (dark navy panel) */}
        <div
          className="animate-fade-up relative flex flex-1 flex-col justify-center gap-[5px] bg-bug-navy pl-3 pr-5 text-white"
          style={{ animationDelay: "180ms" }}
        >
          <BatsmanRow name="SAMSON" runs="33" balls="17" />
          <BatsmanRow name="ABHISHEK" runs="47" balls="17" onStrike />
        </div>

        {/* Lightning divider: navy -> white */}
        <Lightning />

        {/* Center match block (white) */}
        <div className="relative flex flex-col items-center justify-center bg-bug-cream bg-[radial-gradient(circle_at_1px_1px,rgba(22,35,63,0.06)_1px,transparent_0)] bg-[length:9px_9px] px-3 text-bug-navy sm:px-5">
          <div className="flex items-center gap-2 sm:gap-[10px]">
            <span className="text-base font-bold uppercase leading-none tracking-wide sm:text-lg">
              NZ <span className="font-medium text-bug-navy/55">v</span> IND
            </span>

            {/* magenta score with shine */}
            <span className="relative inline-flex items-center overflow-hidden rounded-[3px] bg-bug-magenta px-[7px] py-[3px] text-xl font-bold leading-none text-white shadow-md sm:text-[22px]">
              88-0
              <span className="animate-shine pointer-events-none absolute inset-y-0 -left-6 w-6 bg-white/40 blur-[2px]" />
            </span>

            <span className="flex h-5 w-5 items-center justify-center rounded-[3px] bg-bug-gold text-xs font-bold leading-none text-white sm:h-[22px] sm:w-[22px] sm:text-sm">
              P
            </span>

            <span className="text-sm font-semibold leading-none sm:text-base">
              5.4 <span className="font-medium text-bug-navy/55">OVERS</span>
            </span>
          </div>

          <div className="mt-[3px] text-[11px] font-semibold tracking-[0.12em] text-bug-navy/60 sm:text-xs">
            RUN RATE <span className="text-bug-navy">15.53</span>
          </div>
        </div>

        {/* Lightning divider: white -> navy */}
        <Lightning flip />

        {/* Bowler + this over (dark navy panel) */}
        <div
          className="animate-fade-up relative flex flex-1 flex-col justify-center gap-[6px] bg-bug-navy pl-5 pr-3 text-white"
          style={{ animationDelay: "260ms" }}
        >
          <div className="flex items-baseline gap-3">
            <span className="text-lg font-bold uppercase tracking-wide sm:text-xl">DUFFY</span>
            <span className="ml-auto flex items-baseline gap-2">
              <span className="text-lg font-bold text-bug-gold sm:text-xl">0-31</span>
              <span className="text-sm font-medium text-white/50">1.4</span>
            </span>
          </div>

          <div className="flex items-center gap-[7px]">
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
  return <div className="relative flex items-center justify-center bg-white px-3 sm:px-4">{children}</div>
}

/* Gold lightning-bolt divider between the dark panel and the white center */
function Lightning({ flip }: { flip?: boolean }) {
  return (
    <div
      className="relative w-[14px] shrink-0 bg-bug-cream sm:w-[18px]"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 18 100" preserveAspectRatio="none" className="h-full w-full">
        {/* navy body with zigzag inner edge */}
        <polygon points="0,0 12,0 7,25 15,50 7,75 12,100 0,100" fill="var(--color-bug-navy)" />
        {/* gold bolt tracing the seam */}
        <polygon points="12,0 16,0 11,25 18,50 11,75 16,100 12,100 8,75 15,50 8,25" fill="var(--color-bug-orange)" />
      </svg>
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
        {onStrike && <BatIcon className="h-3.5 w-3.5 text-bug-gold [animation:strike-pulse_1.6s_ease-in-out_infinite]" />}
      </span>
      <span className="min-w-[92px] text-base font-bold uppercase leading-none tracking-wide sm:min-w-[108px] sm:text-lg">
        {name}
      </span>
      <span className="ml-auto text-lg font-bold leading-none text-white sm:text-xl">{runs}</span>
      <span className="w-6 text-right text-xs font-medium text-white/50">{balls}</span>
    </div>
  )
}

function BallDot({ ball, shown, delay }: { ball: Ball; shown: boolean; delay: number }) {
  const styles: Record<Ball["kind"], string> = {
    run: "bg-bug-navy-2 text-white ring-1 ring-white/15",
    boundary: "bg-bug-navy-2 text-white ring-1 ring-white/15",
    six: "bg-bug-magenta text-white",
    empty: "bg-transparent text-transparent ring-1 ring-white/30",
  }
  return (
    <span
      className={`flex h-[19px] w-[19px] items-center justify-center rounded-full text-[11px] font-bold shadow-sm transition-all ${styles[ball.kind]} ${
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
