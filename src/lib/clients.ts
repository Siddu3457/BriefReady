import { getSupabase } from './supabase'
import { emailProblem } from './validate'

// Clients: a freelancer's way to group saved briefs. Row Level Security (docs/supabase.sql) limits
// every query to the signed-in user's own rows. Client details never leave this file for the AI route.
export type Client = { id: string; name: string; email: string | null; phone: string | null; company: string | null; notes: string | null; created_at: string }
export type ClientInput = { name: string; email: string; phone: string; company: string; notes: string }

export const CLIENT_LIMITS = { name: 120, email: 254, phone: 40, company: 120, notes: 2000 } as const
export const emptyClient = (): ClientInput => ({ name: '', email: '', phone: '', company: '', notes: '' })

// True when the error means the database has not had the clients update yet (missing table or column).
export function isMissingSchema(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null
  if (!e) return false
  if (e.code && ['42P01', '42703', 'PGRST204', 'PGRST205', 'PGRST200'].includes(e.code)) return true
  const m = (e.message ?? '').toLowerCase()
  return (m.includes('clients') || m.includes('client_id') || m.includes('status')) && (m.includes('does not exist') || m.includes('could not find') || m.includes('schema cache'))
}

export class ClientsNotSetUp extends Error {
  constructor() { super('Clients need a one-time database update.') }
}

// Checks a client form. Returns a message per field that has a problem; an empty object means it is fine.
export function clientProblems(c: ClientInput): Partial<Record<keyof ClientInput, string>> {
  const out: Partial<Record<keyof ClientInput, string>> = {}
  if (!c.name.trim()) out.name = 'Enter the client’s name.'
  if (c.email.trim()) { const p = emailProblem(c.email); if (p) out.email = p }
  for (const k of Object.keys(CLIENT_LIMITS) as (keyof ClientInput)[]) {
    if (!out[k] && c[k].trim().length > CLIENT_LIMITS[k]) out[k] = `Keep this under ${CLIENT_LIMITS[k]} characters.`
  }
  return out
}

// Blank optional fields are stored as null, not as empty text.
export function toRow(c: ClientInput) {
  const opt = (v: string) => v.trim() || null
  return { name: c.name.trim(), email: opt(c.email), phone: opt(c.phone), company: opt(c.company), notes: opt(c.notes) }
}
export function toInput(c: Client): ClientInput {
  return { name: c.name, email: c.email ?? '', phone: c.phone ?? '', company: c.company ?? '', notes: c.notes ?? '' }
}

function check(error: unknown) {
  if (!error) return
  if (isMissingSchema(error)) throw new ClientsNotSetUp()
  throw error
}

const COLS = 'id, name, email, phone, company, notes, created_at'

export async function listClients(): Promise<Client[]> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('clients').select(COLS).order('name', { ascending: true })
  check(error)
  return (data ?? []) as Client[]
}

export async function getClient(id: string): Promise<Client> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('clients').select(COLS).eq('id', id).single()
  check(error)
  return data as Client
}

export async function addClient(c: ClientInput): Promise<Client> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('clients').insert(toRow(c)).select(COLS).single()
  check(error)
  return data as Client
}

export async function updateClient(id: string, c: ClientInput): Promise<Client> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('clients').update(toRow(c)).eq('id', id).select(COLS).single()
  check(error)
  return data as Client
}

// Its briefs stay, with no client (on delete set null).
export async function deleteClient(id: string) {
  const sb = await getSupabase()
  const { error } = await sb.from('clients').delete().eq('id', id)
  check(error)
}

// What Undo needs to put a deleted client back exactly as it was.
export type RemovedClient = { client: Client; briefIds: string[] }

// Delete a client but remember it and which briefs were theirs, so Undo can restore both. Needs no database change.
export async function removeClient(client: Client): Promise<RemovedClient> {
  const sb = await getSupabase()
  const { data, error } = await sb.from('briefs').select('id').eq('client_id', client.id)
  if (error && !isMissingSchema(error)) throw error
  const briefIds = ((data ?? []) as { id: string }[]).map(r => r.id)
  await deleteClient(client.id)
  return { client, briefIds }
}

// Undo: add the client back with the same id and date, then link its briefs again. Safe to press twice.
export async function restoreClient(r: RemovedClient): Promise<Client> {
  const sb = await getSupabase()
  const { id, created_at } = r.client
  const { data, error } = await sb.from('clients').upsert({ id, created_at, ...toRow(toInput(r.client)) }, { onConflict: 'id' }).select(COLS).single()
  check(error)
  if (r.briefIds.length) {
    const { error: e2 } = await sb.from('briefs').update({ client_id: id }).in('id', r.briefIds)
    check(e2)
  }
  return data as Client
}
