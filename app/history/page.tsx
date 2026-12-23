import { ArrowLeft, History, Search } from 'lucide-react'
import { matchHistory } from '@/lib/live-match'
import { HistoryEntry } from '@/components/history-entry'

export const metadata = { title: 'Match history | Cricket Control' }
export const dynamic = 'force-dynamic'

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{q?: string; page?: string}> }) {
  const params = await searchParams
  const query = typeof params.q === 'string' ? params.q.trim().slice(0,80) : ''
  const page = Math.min(100000, Math.max(1, parseInt(params.page || '', 10) || 1))
  const {rows, current, hasMore} = await matchHistory(query, page)
  const href = (n:number) => `/history?q=${encodeURIComponent(query)}&page=${n}`
  return <main className="min-h-dvh bg-[#0b1018] text-[#e9edf2]">
    <header className="border-b border-[#29313c] bg-[#111923]">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-3 py-4 sm:px-6">
        <a href="/" className="flex min-h-10 items-center gap-2 text-sm font-bold hover:text-[#e9a928]"><ArrowLeft size={18}/> CRICKET CONTROL</a>
        <span className="text-xs font-bold tracking-widest text-[#aeb8c5]">ARCHIVE</span>
      </div>
    </header>
    <section className="mx-auto max-w-5xl px-3 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-3 font-condensed text-3xl font-bold uppercase tracking-wide"><History className="text-[#e9a928]" size={28}/>Match history</h1>
        <form action="/history" role="search" className="flex w-full border border-[#394556] bg-[#111923] sm:w-80">
          <input name="q" defaultValue={query} aria-label="Search by team" maxLength={80} placeholder="Search by team code" className="h-11 min-w-0 flex-1 px-3"/>
          <button aria-label="Search" className="grid size-11 place-items-center bg-[#e9a928] text-[#111923]"><Search size={18}/></button>
        </form>
      </div>
      <div className="mb-3 flex items-center justify-between text-sm text-[#aeb8c5]">
        <span>Last updated · Newest first</span>{query&&<a href="/history" className="text-[#e9a928] underline">Clear search</a>}
      </div>
      <div className="grid gap-3">
        {rows.map(row=>row.state && <div key={row.id}>
          <HistoryEntry state={row.state} current={row.id===current} updated={row.updated}/>
          <a className="inline-flex min-h-10 items-center text-sm font-bold text-bug-gold underline" href={`/stream?matchId=${encodeURIComponent(row.id)}`}>API links for {row.name}</a>
        </div>)}
        {!rows.length&&<div className="border border-[#29313c] bg-[#111923] p-8 text-center">{query?'No matches found for this team.':page>1?'No more matches.':'No saved matches yet.'}</div>}
      </div>
      {(page>1||hasMore)&&<nav aria-label="History pages" className="mt-5 flex items-center justify-between text-sm">
        {page>1&&<a className="p-3 text-[#e9a928]" href={href(page-1)}>Previous</a>}<span>Page {page}</span>
        {hasMore&&<a className="p-3 text-[#e9a928]" href={href(page+1)}>Next</a>}
      </nav>}
    </section>
  </main>
}
