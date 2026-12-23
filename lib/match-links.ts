export const matchSections = ['match', 'score', 'teams', 'players', 'innings', 'deliveries', 'analytics', 'program']

export function matchLinks(id: string): Record<string, string> {
  const base = `/api/matches/${encodeURIComponent(id)}`
  return { all: base, ...Object.fromEntries(matchSections.map(section => [section, `${base}/${section}`])) }
}
