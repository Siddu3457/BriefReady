import { getSupabase } from './supabase'
import type { Snapshot } from './snapshot'
import { ClientsNotSetUp, isMissingSchema } from './clients'

// Saved briefs. Row Level Security (docs/supabase.sql) limits every query to the signed-in user's own rows.
// client_id is optional: a database without the clients update still lists, opens and saves briefs.
// status is optional too: null means the database has not had the status update, so the app hides the status buttons.
export type BriefStatus = 'draft' | 'sent' | 'approved'
export const BRIEF_STATUSES: { value: BriefStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' }, { value: 'sent', label: 'Sent' }, { value: 'approved', label: 'Approved' },
]
export type BriefSummary = { id: string; title: string; created_at: string; has_original: boolean; client_id: string | null; status: BriefStatus | null }
export type BriefRow = { id: string; title: string; brief: Snapshot; original_text: string | null; created_at: string; client_id: string | null }

type Row = { id: string; title: string; created_at: string; original_text: string | null; client_id?: string | null; status?: string | null }
const isStatus = (v: unknown): v is BriefStatus => v === 'draft' || v === 'sent' || v === 'approved'
export const summary = (r: Row): BriefSummary => ({
  id: r.id, title: r.title, created_at: r.created_at, has_original: r.original_text != null, client_id: r.client_id ?? null,
  // A database with the column but an odd value still shows the brief, as a Draft.
  status: r.status === undefined ? null : isStatus(r.status) ? r.status : 'draft',
})

export class StatusNotSetUp extends Error {
  constructor() { super('Brief status needs a one-time database update.') }
}

// Newest database first; each step back drops a column an older database may not have yet.
const LIST_COLUMNS = ['id, title, created_at, original_text, client_id, status', 'id, title, created_at, original_text, client_id', 'id, title, created_at, original_text']

export async function listBriefs(clientId?: string): Promise<BriefSummary[]> {
  const sb = await getSupabase()
  for (const cols of LIST_COLUMNS) {
    if (clientId && !cols.includes('client_id')) throw new ClientsNotSetUp()
    let q = sb.from('briefs').select(cols).order('created_at', { ascending: false })
    if (clientId) q = q.eq('client_id', clientId)
    const { data, error } = await q
    if (!error) return ((data ?? []) as unknown as Row[]).map(summary)
    if (!isMissingSchema(error)) throw error
  }
  return []
}

// One click on Draft, Sent or Approved.
export async function setBriefStatus(id: string, status: BriefStatus) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').update({ status }).eq('id', id)
  if (error) throw isMissingSchema(error) ? new StatusNotSetUp() : error
}

export async function getBrief(id: string): Promise<BriefRow> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('id, title, brief, original_text, created_at, client_id').eq('id', id).single()
  if (!error) return data as BriefRow
  if (!isMissingSchema(error)) throw error
  // Older database without client_id.
  const old = await sb.from('briefs').select('id, title, brief, original_text, created_at').eq('id', id).single()
  if (old.error) throw old.error
  return { ...(old.data as Omit<BriefRow, 'client_id'>), client_id: null }
}

// The database keeps at most 3,000 characters of the original text (docs/supabase.sql), but a pasted conversation
// can be 12,000. Rather than fail the save, keep the start of it and say so.
export const ORIGINAL_LIMIT = 3000
export function fitOriginal(original: string | null): { text: string | null; trimmed: boolean } {
  // Counted in code points, as Postgres char_length does, so Hindi or emoji text is never cut mid-character.
  if (original == null || Array.from(original).length <= ORIGINAL_LIMIT) return { text: original, trimmed: false }
  return { text: Array.from(original).slice(0, ORIGINAL_LIMIT).join(''), trimmed: true }
}

// Returns whether the original text had to be shortened to fit.
export async function saveBrief(title: string, brief: Snapshot, original: string | null, clientId: string | null = null): Promise<{ trimmed: boolean }> {
  const sb = await getSupabase()
  const fit = fitOriginal(original)
  const row: Record<string, unknown> = { title: title.trim().slice(0, 120) || 'Untitled brief', brief, original_text: fit.text }
  if (clientId) row.client_id = clientId
  const { error } = await sb.from('briefs').insert(row)
  if (error) throw isMissingSchema(error) ? new ClientsNotSetUp() : error
  return { trimmed: fit.trimmed }
}

// Saves the open brief over the saved one, instead of adding a second copy. Returns whether the original text was shortened.
export async function updateBrief(id: string, brief: Snapshot, original: string | null): Promise<{ trimmed: boolean }> {
  const sb = await getSupabase()
  const fit = fitOriginal(original)
  const { error } = await sb.from('briefs').update({ brief, original_text: fit.text }).eq('id', id)
  if (error) throw error
  return { trimmed: fit.trimmed }
}

// The saved brief's status, or null when the database has no status column yet.
export async function getBriefStatus(id: string): Promise<BriefStatus | null> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('status').eq('id', id).single()
  if (error || !data) return null
  const v = (data as { status?: unknown }).status
  return isStatus(v) ? v : v === undefined ? null : 'draft'
}

export const TITLE_LIMIT = 120
// Whitespace is collapsed. An empty name is rejected (message), a too-long one is not silently cut (message).
export function checkTitle(raw: string): { ok: true; title: string } | { ok: false; message: string } {
  const title = raw.replace(/\s+/g, ' ').trim()
  if (!title) return { ok: false, message: 'Give the brief a name.' }
  if (Array.from(title).length > TITLE_LIMIT) return { ok: false, message: `Keep the name to ${TITLE_LIMIT} characters or fewer.` }
  return { ok: true, title }
}

// Returns the name that was saved.
export async function renameBrief(id: string, raw: string): Promise<string> {
  const c = checkTitle(raw)
  if (!c.ok) throw new Error(c.message)
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').update({ title: c.title }).eq('id', id)
  if (error) throw error
  return c.title
}

// Move a brief to a client, or to no client (null).
export async function setBriefClient(id: string, clientId: string | null) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').update({ client_id: clientId }).eq('id', id)
  if (error) throw isMissingSchema(error) ? new ClientsNotSetUp() : error
}

export async function deleteBrief(id: string) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').delete().eq('id', id)
  if (error) throw error
}

// "<name> (copy)", cut inside the name (never the suffix) so the result still fits the 120-character limit.
export const COPY_SUFFIX = ' (copy)'
export function copyTitle(title: string): string {
  const name = title.replace(/\s+/g, ' ').trim() || 'Untitled brief'
  const room = TITLE_LIMIT - COPY_SUFFIX.length
  const chars = Array.from(name)
  return (chars.length > room ? chars.slice(0, room).join('').trimEnd() : name) + COPY_SUFFIX
}

// Copies a saved brief as a new one: same content, original request and client. Status is not copied (a copy starts as a Draft).
// Uses the existing briefs table only. Returns the new row so the list can show it straight away.
export async function duplicateBrief(id: string): Promise<BriefSummary> {
  const src = await getBrief(id)
  const sb = await getSupabase()
  const row: Record<string, unknown> = { title: copyTitle(src.title), brief: src.brief, original_text: fitOriginal(src.original_text).text }
  if (src.client_id) row.client_id = src.client_id
  const { data, error } = await sb.from('briefs').insert(row).select('*').single()
  if (error) throw isMissingSchema(error) ? new ClientsNotSetUp() : error
  return summary(data as Row)
}
