import { BroadcastConsole } from '@/components/broadcast-console'
import { liveMatch } from '@/lib/live-match'

export const dynamic = 'force-dynamic'

export default async function Page() {
  return <BroadcastConsole initial={await liveMatch()} />
}
