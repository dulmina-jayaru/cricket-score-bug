import { MatchSummary } from './match-summary'
import { ChevronDown } from 'lucide-react'
import { currentInnings, overs, resultText, scorecard, type MatchState } from '@/lib/cricket'

function InningsCard({state, number}: {state: MatchState; number: number}) {
  const {batters, bowlers} = scorecard(state)
  const table = 'w-full text-right text-sm tabular-nums [&_tr]:border-b [&_tr]:border-[#29313c] [&_th]:py-2 [&_td]:py-2 [&_th:first-child]:text-left [&_th:first-child]:w-1/2 [&_th:first-child]:break-words table-fixed'
  return <section className="min-w-0 border-t border-[#29313c] p-4">
    <h3 className="mb-3 text-base font-bold text-[#e9a928]">Innings {number} · {state.batting} {state.runs}/{state.wickets} ({overs(state.legalBalls)} ov)</h3>
    {!state.deliveries.length?<p className="text-sm text-[#aeb8c5]">No deliveries recorded.</p>:<div className="grid items-start gap-5 md:grid-cols-2">
      <table className={table} aria-label={`${state.batting} batting`}>
        <thead className="text-[#aeb8c5]"><tr><th>BATTER</th><th>R</th><th>B</th><th>4s</th><th>6s</th></tr></thead>
        <tbody>{batters.map(b=><tr key={b.name}><th scope="row">{b.name}{b.out&&<span className="block font-normal text-[#aeb8c5]">{b.out}</span>}</th><td>{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td></tr>)}</tbody>
      </table>
      <table className={table} aria-label={`${state.bowling} bowling`}>
        <thead className="text-[#aeb8c5]"><tr><th>BOWLER</th><th>O</th><th>R</th><th>W</th></tr></thead>
        <tbody>{bowlers.map(b=><tr key={b.name}><th scope="row">{b.name}</th><td>{b.overs}</td><td>{b.runs}</td><td>{b.wickets}</td></tr>)}</tbody>
      </table>
    </div>}
  </section>
}

export function HistoryEntry({state, updated, current}: {state:MatchState; updated:Date|null; current:boolean}) {
  const first=state.innings1
  const status=state.matchOver?'ENDED':current?'CURRENT':'ARCHIVED'
  return <details className="group min-w-0 border border-[#29313c] bg-[#111923] open:border-[#526178]">
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 hover:bg-[#182231] [&::-webkit-details-marker]:hidden">
      <div className="min-w-0 flex-1">
        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs font-bold tracking-wider text-[#aeb8c5]">
          <span className={current?'text-[#e9a928]':''}>{status}</span>
          {updated&&<time dateTime={updated.toISOString()}>{updated.toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})} UTC</time>}
          <span>{state.maxOvers} OVERS</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-xl">{state.home} <span className="text-sm font-normal text-[#aeb8c5]">vs</span> {state.away}</strong>
          <div className="flex flex-wrap gap-x-5 text-lg font-bold tabular-nums">
            {first&&<span>{first.batting} {first.runs}/{first.wickets} <small className="text-[#aeb8c5]">({overs(first.legalBalls)})</small></span>}
            <span>{state.batting} {state.runs}/{state.wickets} <small className="text-[#aeb8c5]">({overs(state.legalBalls)})</small></span>
          </div>
        </div>
        <p className="mt-2 text-sm text-[#aeb8c5]">{resultText(state)??(state.matchOver?`Ended in innings ${currentInnings(state)} · No result`:`Innings ${currentInnings(state)}${state.target?` · Target ${state.target}`:''}`)}</p>
      </div>
      <span className="flex items-center gap-2 text-sm font-bold text-[#e9a928]"><span className="max-sm:sr-only">Scorecard</span><ChevronDown size={18} className="group-open:rotate-180"/></span>
    </summary>
    {state.matchOver && <div className="p-4 pt-0"><MatchSummary state={state}/></div>}
    {first&&<InningsCard number={1} state={{...state,...first,deliveries:first.deliveries??[],striker:'',nonStriker:'',bowler:''}}/>}
    <InningsCard state={state} number={currentInnings(state)}/>
  </details>
}
