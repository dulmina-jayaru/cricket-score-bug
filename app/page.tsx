"use client"

import { useState } from "react"
import { ScoreBug } from "@/components/score-bug"

export default function Page() {
  const [replayKey, setReplayKey] = useState(0)

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-black">
      {/* Stadium background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url(/field.png)" }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" aria-hidden="true" />

      {/* Replay control */}
      <div className="relative z-10 flex justify-center p-4">
        <button
          onClick={() => setReplayKey((k) => k + 1)}
          className="rounded-full bg-white/90 px-5 py-2 font-sans text-sm font-semibold text-bug-navy shadow-lg backdrop-blur transition hover:bg-white"
        >
          Replay animation
        </button>
      </div>

      {/* Score bug pinned to bottom */}
      <div className="relative z-10 mt-auto w-full">
        <div key={replayKey}>
          <ScoreBug />
        </div>
      </div>
    </main>
  )
}
