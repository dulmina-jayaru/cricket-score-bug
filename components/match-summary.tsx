import { Permanent_Marker } from 'next/font/google'
import { overs, resultText, scorecard, type MatchState, type BatterCard, type BowlerCard, type Team } from '@/lib/cricket'
import styles from './match-summary.module.css'

const marker = Permanent_Marker({weight:'400', subsets:['latin']})
type Performance = { name: string; team: string; bat?: BatterCard; bowl?: BowlerCard }
const wicketValue = 20
const points = (p: Performance) => (p.bat?.runs ?? 0) + wicketValue * (p.bowl?.wickets ?? 0)
const economy = (b: BowlerCard) => b.balls ? b.runs * 6 / b.balls : Infinity
const compareBowling = (a: BowlerCard,b: BowlerCard) => b.wickets-a.wickets || economy(a)-economy(b) || b.balls-a.balls || a.runs-b.runs
const rate = (b: BowlerCard) => b.balls ? b.economy.toFixed(2) : '—'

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
    batters.sort((a,b) => b.runs-a.runs || a.balls-b.balls)
    bowlers.sort(compareBowling)
    return { side, batters:batters.slice(0,3), bowlers:bowlers.slice(0,3) }
  })
  const ranked = [...players.values()].filter(p => p.name && points(p)>0).sort((a,b) => points(b)-points(a) || (b.bat?.runs ?? 0)-(a.bat?.runs ?? 0) || (b.bat?.strikeRate ?? 0)-(a.bat?.strikeRate ?? 0) || (a.bowl?.runs ?? 0)-(b.bowl?.runs ?? 0))
  const bestBowler = summaries.flatMap(({side,bowlers}) => bowlers.map(b => ({...b, team:side.bowling})))
    .filter(b => b.name && (b.balls || b.wickets)).sort(compareBowling)[0]
  return { summaries, best: ranked[0], bestBowler }
}

function Leaders({batters,bowlers}: ReturnType<typeof matchHighlights>['summaries'][number]) {
  if (!batters.length && !bowlers.length) return <p>No delivery details available</p>
  return <div className={styles.columns}>
    <table aria-label="Leading batters"><thead><tr><th>Batter</th><th>Runs</th><th>Balls</th></tr></thead>
      <tbody>{batters.map(b=><tr key={b.name}><th scope="row">{b.name}</th><td>{b.runs}{!b.out && '*'}</td><td>{b.balls}</td></tr>)}</tbody>
    </table>
    <table aria-label="Leading bowlers"><thead><tr><th>Bowler</th><th>W/R</th><th>Econ</th></tr></thead>
      <tbody>{bowlers.map(b=><tr key={b.name}><th scope="row">{b.name}</th><td>{b.wickets}/{b.runs}</td><td>{rate(b)}</td></tr>)}</tbody>
    </table>
  </div>
}

type Props = {state: MatchState; broadcast?: boolean; homeTeam?: Team; awayTeam?: Team}
export function MatchSummary({state,broadcast=false,homeTeam,awayTeam}: Props) {
  const { summaries, best, bestBowler } = matchHighlights(state)
  const team = (code:string) => [homeTeam,awayTeam].find(t=>t?.shortName===code)
  return <section aria-label="Match summary" className={`${styles.frame} ${broadcast?styles.air:styles.panel}`}>
    <div className={styles.content}>
      <header>
        <h2 className={marker.className}>Match Summary</h2>
        <p>{homeTeam?.name || state.home} v {awayTeam?.name || state.away}</p>
      </header>
      {summaries.map((summary,i)=>{
        const {side}=summary
        const club=team(side.batting)
        return <section key={i}>
          <h3 className={styles.strip}>
            {club?.logoUrl && <img alt="" src={club.logoUrl}/>}
            <strong>{club?.name || side.batting}</strong>
            <span>{overs(side.legalBalls)} overs</span>
            <b aria-label={`${side.runs} runs for ${side.wickets} wickets`}>{side.wickets}-{side.runs}</b>
          </h3>
          <Leaders {...summary}/>
        </section>
      })}
      <div className={styles.awards}>
        <div><h3>Best performer</h3>{best ? <><strong>{best.name} · {best.team}</strong><p>{[best.bat && `${best.bat.runs} off ${best.bat.balls}`, best.bowl && `${best.bowl.wickets}/${best.bowl.runs} in ${best.bowl.overs} ov`].filter(Boolean).join(' · ')}</p></> : 'No runs or wickets'}</div>
        <div><h3>Best bowler</h3>{bestBowler ? <><strong>{bestBowler.name} · {bestBowler.team}</strong><p>{bestBowler.wickets}/{bestBowler.runs} in {bestBowler.overs} ov · Econ {rate(bestBowler)}</p></> : 'No eligible spells'}</div>
      </div>
      <footer className={styles.strip}>{resultText(state) ?? 'Match ended · No result'}</footer>
    </div>
    {!broadcast && <details className={styles.rules}><summary>How awards are ranked</summary>Best performer: 1 point per run and {wicketValue} per credited wicket. Best bowler: most wickets, then lowest economy, then most legal balls. A star means not out.</details>}
  </section>
}
