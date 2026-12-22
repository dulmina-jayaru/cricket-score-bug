import { Trophy } from 'lucide-react'
import { overs, resultText, scorecard, type MatchState, type BatterCard, type BowlerCard } from '@/lib/cricket'

type Performance = { name: string; team: string; bat?: BatterCard; bowl?: BowlerCard }
const wicketValue = 20
const points = (p: Performance) => (p.bat?.runs ?? 0) + wicketValue * (p.bowl?.wickets ?? 0)

export function matchHighlights(state: MatchState) {
  const players = new Map<string, Performance>()
  function player(team: string, name: string) {
    const key = JSON.stringify([team, name])
    const row = players.get(key) ?? { team, name }
    players.set(key, row)
    return row
  }
  const innings = state.innings1 ? [state.innings1, state] : [state]
  const summaries = innings.map(side => {
    const { batters, bowlers } = scorecard({ ...state, deliveries: side.deliveries ?? [], striker: '', nonStriker: '', bowler: '' })
    for (const b of batters) player(side.batting, b.name).bat = b
    for (const b of bowlers) player(side.bowling, b.name).bowl = b
    const batter = batters.sort((a,b) => b.runs-a.runs || a.balls-b.balls)[0]
    const bowler = bowlers.sort((a,b) => b.wickets-a.wickets || a.runs-b.runs || b.balls-a.balls)[0]
    return { side, batter, bowler }
  })
  const ranked = [...players.values()].filter(p => p.name && points(p)>0).sort((a,b) => points(b)-points(a) || (b.bat?.runs ?? 0)-(a.bat?.runs ?? 0) || (b.bat?.strikeRate ?? 0)-(a.bat?.strikeRate ?? 0) || (a.bowl?.runs ?? 0)-(b.bowl?.runs ?? 0))
  return { summaries, best: ranked[0] }
}

export function MatchSummary({state, broadcast=false}: {state: MatchState; broadcast?: boolean}) {
  const { summaries, best } = matchHighlights(state)
  const clip = broadcast ? 'truncate' : 'break-words'
  return <section aria-label="Match summary" className={`min-w-0 bg-bug-navy text-bug-cream tabular-nums ${broadcast?'':'text-sm'}`}>
    <header className="bg-bug-navy-2 px-[1em] py-[.7em]">
      <h2 className="text-[.85em] font-bold tracking-widest text-bug-gold">MATCH SUMMARY</h2>
      <p className={`text-[1.4em] font-bold ${clip}`}>{resultText(state) ?? 'Match ended · No result'}</p>
    </header>
    {summaries.map(({side,batter,bowler},i)=><div key={i} className="border-b border-bug-cream/20 px-[1em] py-[.65em]">
      <div className="flex items-baseline justify-between gap-2 text-[1.3em] font-bold"><span className={clip}>{side.batting}</span><span className="shrink-0">{side.runs}/{side.wickets} <small className="font-normal opacity-80">({overs(side.legalBalls)} ov)</small></span></div>
      {batter && bowler ? <div className="grid grid-cols-2 gap-3">
        <div className={clip}><span className="block text-[.82em] text-bug-gold">Top batter</span>{batter.name} <b>{batter.runs}{!batter.out && '*'} ({batter.balls})</b></div>
        <div className={`text-right ${clip}`}><span className="block text-[.82em] text-bug-gold">Top bowler · {side.bowling}</span>{bowler.name} <b>{bowler.wickets}/{bowler.runs} ({bowler.overs})</b></div>
      </div> : <p>No delivery details available</p>}
    </div>)}
    <div className="flex items-center gap-[.8em] bg-bug-gold px-[1em] py-[.75em] text-bug-navy">
      <Trophy aria-hidden className="size-[2em] shrink-0"/>
      <div className="min-w-0">
        <h3 className="text-[.85em] font-bold tracking-widest">BEST PERFORMER</h3>
        {best ? <><p className={`text-[1.35em] font-bold ${clip}`}>{best.name} · {best.team}</p>
          <p>{[best.bat && `${best.bat.runs} off ${best.bat.balls} balls`, best.bowl && `${best.bowl.wickets}/${best.bowl.runs} in ${best.bowl.overs} ov`].filter(Boolean).join(' · ')}</p></> : <p>No runs or credited wickets recorded</p>}
      </div>
    </div>
    {!broadcast && best && <p className="px-3 py-2 text-xs text-bug-cream/80">Ranking: 1 point per run and {wicketValue} per wicket across both innings.</p>}
  </section>
}
