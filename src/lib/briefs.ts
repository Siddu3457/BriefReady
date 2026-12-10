import { getSupabase } from './supabase'
import type { Snapshot } from './snapshot'

// Saved briefs. Row Level Security (docs/supabase.sql) limits every query to the signed-in user's own rows.
export type BriefSummary = { id: string; title: string; created_at: string; has_original: boolean }
export type BriefRow = { id: string; title: string; brief: Snapshot; original_text: string | null; created_at: string }

export async function listBriefs(): Promise<BriefSummary[]> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('id, title, created_at, original_text').order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(r => ({ id: r.id, title: r.title, created_at: r.created_at, has_original: r.original_text != null }))
}

export async function getBrief(id: string): Promise<BriefRow> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('id, title, brief, original_text, created_at').eq('id', id).single()
  if (error) throw error
  return data as BriefRow
}

export async function saveBrief(title: string, brief: Snapshot, original: string | null) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').insert({ title: title.trim().slice(0, 120) || 'Untitled brief', brief, original_text: original })
  if (error) throw error
}

export async function renameBrief(id: string, title: string) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').update({ title: title.trim().slice(0, 120) || 'Untitled brief' }).eq('id', id)
  if (error) throw error
}

export async function deleteBrief(id: string) {
  const sb = await getSupabase()
  const { error } = await sb.from('briefs').delete().eq('id', id)
  if (error) throw error
}
