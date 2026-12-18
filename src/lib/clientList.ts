import type { BriefStatus, BriefSummary } from './briefs'
import type { Client } from './clients'

// Pure helpers for the Clients list: a one-line summary per client, search, and sorting.
// Nothing here talks to the network or to the AI.

export type ClientSummary = { count: number; latest: BriefSummary | null; open: number }

// "Open" means a brief that is not Approved yet. It is only counted when the database has brief status.
export function summarise(briefs: BriefSummary[]): ClientSummary {
  let latest: BriefSummary | null = null
  let open = 0
  for (const b of briefs) {
    if (!latest || b.created_at > latest.created_at) latest = b
    if (b.status && b.status !== 'approved') open++
  }
  return { count: briefs.length, latest, open }
}

export function groupByClient(briefs: BriefSummary[]): Record<string, BriefSummary[]> {
  const out: Record<string, BriefSummary[]> = {}
  for (const b of briefs) if (b.client_id) (out[b.client_id] ??= []).push(b)
  return out
}

const LABEL: Record<BriefStatus, string> = { draft: 'Draft', sent: 'Sent', approved: 'Approved' }

// e.g. "3 briefs · latest Sent · 2 not approved yet", or "No briefs yet".
export function summaryLine(s: ClientSummary): string {
  if (!s.count) return 'No briefs yet'
  const parts = [`${s.count} brief${s.count === 1 ? '' : 's'}`]
  if (s.latest?.status) {
    parts.push(`latest ${LABEL[s.latest.status]}`)
    parts.push(s.open ? `${s.open} not approved yet` : 'all approved')
  }
  return parts.join(' · ')
}

export const norm = (s: string) => s.normalize('NFKC').toLowerCase().trim()

// Matches the name, company or email, ignoring case and extra spaces. An empty search keeps everyone.
export function filterClients(list: Client[], query: string): Client[] {
  const q = norm(query)
  if (!q) return list
  return list.filter(c => [c.name, c.company, c.email].some(v => v && norm(v).includes(q)))
}

export type ClientSort = 'recent' | 'name'

// Recent first: the newest brief (or, with no briefs, when the client was added). Ties fall back to name.
export function sortClients(list: Client[], by: Record<string, ClientSummary>, sort: ClientSort): Client[] {
  const when = (c: Client) => by[c.id]?.latest?.created_at ?? c.created_at
  const out = [...list]
  out.sort((a, b) => sort === 'name' || when(a) === when(b)
    ? a.name.localeCompare(b.name)
    : when(a) < when(b) ? 1 : -1)
  return out
}

// My briefs search: matches the brief name, its client's name and its status label, ignoring case and extra spaces.
// The status filter (All, Draft, Sent, Approved) narrows first, then the search runs inside it.
// Plain substring matching (no regex), so characters like ( [ * ? are safe. An empty search keeps everything.
export function filterBriefs(list: BriefSummary[], query: string, clients: Client[] | null, status: BriefStatus | 'all' = 'all'): BriefSummary[] {
  if (status !== 'all') list = list.filter(b => b.status === status)
  const q = norm(query)
  if (!q) return list
  const names = new Map((clients ?? []).map(c => [c.id, c.name]))
  return list.filter(b => [b.title, b.client_id ? names.get(b.client_id) : null, b.status ? LABEL[b.status] : null]
    .some(v => v && norm(v).includes(q)))
}
