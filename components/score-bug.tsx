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

      <div className="flex h-16 w-full items-stretch sm:h-[70px]">
        {/* India flag */}
        <FlagCell edge="left">
          <IndiaFlag className="h-full w-full" />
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

            {/* magenta score */}
            <span className="inline-flex items-center rounded-[3px] bg-bug-magenta px-[7px] py-[3px] text-xl font-bold leading-none text-white sm:text-[22px]">
              88-0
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
        <FlagCell edge="right">
          <NewZealandFlag className="h-full w-full" />
        </FlagCell>
      </div>

      {/* bottom gold hairline */}
      <div className="h-[3px] w-full bg-bug-orange" />
    </div>
  )
}

function FlagCell({ children, edge }: { children: React.ReactNode; edge: "left" | "right" }) {
  return (
    <div className="flex shrink-0 items-stretch">
      {edge === "right" && <div className="w-[3px] bg-bug-orange" />}
      <div className="h-full w-[76px] overflow-hidden sm:w-[92px]">{children}</div>
      {edge === "left" && <div className="w-[3px] bg-bug-orange" />}
    </div>
  )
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
        {onStrike && <BatIcon className="h-3.5 w-3.5 text-bug-gold" />}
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
    run: "bg-bug-navy-2 text-white",
    boundary: "bg-bug-navy-2 text-white",
    six: "bg-bug-magenta text-white",
    empty: "bg-transparent text-transparent ring-1 ring-white/40",
  }
  return (
    <span
      className={`flex h-[19px] w-[19px] items-center justify-center rounded-full text-[11px] font-bold transition-transform ${styles[ball.kind]} ${
        shown ? "animate-pop" : "scale-0 opacity-0"
      }`}
      style={{ animationDelay: `${delay}ms` }}
    >
      {ball.label}
    </span>
  )
}

/* Cricket bat strike indicator: angled blade with a short handle */
function BatIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <g transform="rotate(45 12 12)">
        {/* handle */}
        <rect x="10.6" y="1" width="2.8" height="6" rx="1.4" />
        {/* blade */}
        <rect x="9.2" y="7.4" width="5.6" height="15" rx="2.2" />
      </g>
    </svg>
  )
}
