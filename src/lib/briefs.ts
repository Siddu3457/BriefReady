import { getSupabase } from './supabase'
import type { Snapshot } from './snapshot'
import { ClientsNotSetUp, isMissingSchema } from './clients'

// Saved briefs. Row Level Security (docs/supabase.sql) limits every query to the signed-in user's own rows.
// client_id is optional: a database without the clients update still lists, opens and saves briefs.
export type BriefSummary = { id: string; title: string; created_at: string; has_original: boolean; client_id: string | null }
export type BriefRow = { id: string; title: string; brief: Snapshot; original_text: string | null; created_at: string }

type Row = { id: string; title: string; created_at: string; original_text: string | null; client_id?: string | null }
const summary = (r: Row): BriefSummary => ({ id: r.id, title: r.title, created_at: r.created_at, has_original: r.original_text != null, client_id: r.client_id ?? null })

export async function listBriefs(clientId?: string): Promise<BriefSummary[]> {
  const sb = await getSupabase()
  let q = sb.from('briefs').select('id, title, created_at, original_text, client_id').order('created_at', { ascending: false })
  if (clientId) q = q.eq('client_id', clientId)
  const { data, error } = await q
  if (!error) return (data ?? []).map(summary)
  if (!isMissingSchema(error)) throw error
  if (clientId) throw new ClientsNotSetUp()
  // Older database without client_id: list as before.
  const old = await sb.from('briefs').select('id, title, created_at, original_text').order('created_at', { ascending: false })
  if (old.error) throw old.error
  return (old.data ?? []).map(summary)
}

export async function getBrief(id: string): Promise<BriefRow> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('id, title, brief, original_text, created_at').eq('id', id).single()
  if (error) throw error
  return data as BriefRow
}

export async function saveBrief(title: string, brief: Snapshot, original: string | null, clientId: string | null = null) {
  const sb = await getSupabase()
  const row: Record<string, unknown> = { title: title.trim().slice(0, 120) || 'Untitled brief', brief, original_text: original }
  if (clientId) row.client_id = clientId
  const { error } = await sb.from('briefs').insert(row)
  if (error) throw isMissingSchema(error) ? new ClientsNotSetUp() : error
}

export async function renameBrief(id: string, title: string) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').update({ title: title.trim().slice(0, 120) || 'Untitled brief' }).eq('id', id)
  if (error) throw error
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
