import { useEffect, useState } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import { authConfigured, getSupabase } from './supabase'
import { aiFixesFrom, checkAiFindings, type AiFix, type AiSuggestion } from './aiCheck'
import { describeMasked, maskPii, unmaskPii, type Masked } from './pii'
export type { AiFix, AiSuggestion } from './aiCheck'

// Optional AI assist through our own /api/ai route. Keys live on the server; the browser never sees them.
// Nothing is sent until the user presses an AI button, and every quote an AI returns is checked against the message.

export type ProviderId = 'gemini' | 'groq' | 'openrouter'
export type ProviderInfo = { id: ProviderId; name: string; connected: boolean; keyVar: string; signup: string }
// limit: AI checks each user may make per hour (null: no limit).
export type AiStatus = { enabled: boolean; model: string | null; auto: string[]; providers: ProviderInfo[]; limit?: number | null }
export type ModelInfo = { id: string; provider: ProviderId; label: string; context?: number }
export type Run = { model: string; ok: boolean; result?: unknown; error?: string }

// ---------- Settings, kept in this browser only ----------
export type AiMode = 'auto' | 'choose' | 'team'
export type AiSettings = { mode: AiMode; review: string | null; polish: string | null; team: string[]; agreeOnly: boolean }
const SETTINGS_KEY = 'briefready-ai-settings'
export const DEFAULT_SETTINGS: AiSettings = { mode: 'auto', review: null, polish: null, team: [], agreeOnly: true }
export const MAX_TEAM = 3

export function loadSettings(): AiSettings {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') } } catch { return DEFAULT_SETTINGS }
}
export function saveSettings(s: AiSettings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)) } catch { /* storage blocked: applies to this visit only */ }
  window.dispatchEvent(new Event('briefready-ai-settings'))
}
export function useAiSettings(): [AiSettings, (s: AiSettings) => void] {
  const [s, set] = useState(loadSettings)
  useEffect(() => {
    const on = () => set(loadSettings())
    window.addEventListener('briefready-ai-settings', on); window.addEventListener('storage', on)
    return () => { window.removeEventListener('briefready-ai-settings', on); window.removeEventListener('storage', on) }
  }, [])
  return [s, saveSettings]
}

// ---------- Names and the "best model" suggestion ----------
export const providerOf = (ref: string) => ref.slice(0, ref.indexOf(':')) as ProviderId
export const modelName = (ref: string) => ref.slice(ref.indexOf(':') + 1)
export const PROVIDER_NAME: Record<ProviderId, string> = { gemini: 'Google Gemini', groq: 'Groq', openrouter: 'OpenRouter' }

// A simple, explainable ranking: models known to follow JSON instructions well and quote accurately come first.
// Review needs careful, exact quoting; Polish needs good writing. Larger models rank higher; tiny ones last.
const PREFER: Record<'review' | 'polish', RegExp[]> = {
  review: [/^gemini:gemini-[\d.]+-flash$/, /gpt-oss-120b/, /llama-3\.3-70b/, /^gemini:gemini-[\d.]+-flash/, /qwen.*(32b|72b|235b)/i, /70b|120b|235b/i, /^openrouter:openrouter\/free$/, /gemma-.*(27b|12b)/],
  polish: [/^gemini:gemini-[\d.]+-flash$/, /llama-3\.3-70b/, /gpt-oss-120b/, /^gemini:gemini-[\d.]+-flash/, /70b|120b|235b/i, /gemma-.*(27b|12b)/, /^openrouter:openrouter\/free$/],
}
export function scoreModel(ref: string, task: 'review' | 'polish'): number {
  const i = PREFER[task].findIndex(r => r.test(ref))
  let score = i < 0 ? 0 : 100 - i * 10
  if (/\b(1b|1\.7b|2b|3b|mini|nano|tiny)\b|-(1b|2b|3b)\b/i.test(ref)) score -= 30
  return score
}
export function bestModel(models: ModelInfo[], task: 'review' | 'polish'): string | null {
  return [...models].sort((a, b) => scoreModel(b.id, task) - scoreModel(a.id, task))[0]?.id ?? null
}
// The team to suggest: the best model from each provider, so different AIs check each other.
export function bestTeam(models: ModelInfo[]): string[] {
  const out: string[] = []
  for (const p of ['gemini', 'groq', 'openrouter'] as ProviderId[]) {
    const b = bestModel(models.filter(m => m.provider === p), 'review')
    if (b) out.push(b)
  }
  return out.slice(0, MAX_TEAM)
}

// ---------- Calls ----------
// With accounts set up the server only answers signed-in users, so each call carries the Supabase access token.
async function authHeaders(): Promise<Record<string, string>> {
  if (!authConfigured) return {}
  try {
    const { data } = await (await getSupabase()).auth.getSession()
    return data.session?.access_token ? { authorization: `Bearer ${data.session.access_token}` } : {}
  } catch { return {} }
}

export async function aiStatus(): Promise<AiStatus> {
  const off: AiStatus = { enabled: false, model: null, auto: [], providers: [] }
  try {
    const r = await fetch('/api/ai', { headers: { accept: 'application/json' } })
    if (!r.ok) return off
    const j = await r.json() as Partial<AiStatus>
    return { enabled: !!j.enabled, model: j.model ?? null, auto: j.auto ?? [], providers: j.providers ?? [], limit: typeof j.limit === 'number' ? j.limit : null }
  } catch { return off }
}
export async function aiModels(): Promise<{ models: ModelInfo[]; errors: Record<string, string> }> {
  const r = await fetch('/api/ai?list=1', { headers: await authHeaders() })
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in to see the model list.' : 'Could not load the model list.')
  return r.json()
}

// The server gives up on a model after 20 s and on the whole request after about 55 s (Vercel allows 60).
// The browser waits a little longer than that, then stops, so a lost answer never leaves "Asking the AI…" for ever.
export const AI_TIMEOUT_MS = 65_000
type Reply = { left?: number | null; masked?: number; model?: string; result?: unknown; runs?: Run[]; skipped?: { model: string; error: string }[]; error?: string }
export async function post(payload: object, timeoutMs = AI_TIMEOUT_MS): Promise<Reply> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  let r: Response
  try {
    r = await fetch('/api/ai', { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(payload) })
  } catch {
    clearTimeout(timer)
    throw new Error(ctrl.signal.aborted ? 'The AI took too long to answer. Try again, or pick a faster model in AI settings.' : 'Could not reach the AI service. Check your connection and try again.')
  }
  const j = await r.json().catch(() => ({})).finally(() => clearTimeout(timer)) as Reply
  if (!r.ok) throw new Error(j.error ?? aiStatusMessage(r.status))
  return j
}
// When the server answered with an error page instead of our JSON (a host timeout, an outage).
export function aiStatusMessage(status: number): string {
  if (status === 401) return 'Your sign-in has expired. Sign out and sign in again to use AI assist.'
  if (status === 413) return 'The message is too long for AI assist. Trim older messages and try again.'
  if (status === 429) return 'AI assist is busy right now. Wait a minute, then try again.'
  if (status === 504 || status === 408) return 'The AI took too long to answer. Try again, or pick a faster model in AI settings.'
  return 'The AI service did not answer. Try again.'
}

// Which models to send, from the settings. The server adds the automatic defaults as backups.
export function modelsFor(task: 'review' | 'polish', s: AiSettings): { mode: 'single' | 'team'; models: string[] } {
  if (task === 'review' && s.mode === 'team' && s.team.length) return { mode: 'team', models: s.team.slice(0, MAX_TEAM) }
  if (task === 'review' && s.mode === 'team') return { mode: 'team', models: [] }
  const pick = s.mode === 'choose' ? s[task] : null
  return { mode: 'single', models: pick ? [pick] : [] }
}

// ---------- Not asking twice ----------
// The same question gets the same answer (the models run at a low temperature), so an answer is kept for this
// visit, keyed by a hash of exactly what would be sent: the masked text, the decisions asked about and the models.
// Pressing the button again for an unchanged message shows the kept answer at once, with no AI call, and two
// presses while a request is on its way share that one request. Kept in memory only: a reload forgets it.
export function hashKey(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return (h >>> 0).toString(36) + ':' + s.length.toString(36)
}
const MAX_CACHE = 20
const answers = new Map<string, Promise<unknown>>()
function once<T>(key: string, call: () => Promise<T>): { promise: Promise<T>; cached: boolean } {
  const hit = answers.get(key) as Promise<T> | undefined
  if (hit) return { promise: hit, cached: true }
  const promise = call()
  answers.set(key, promise)
  if (answers.size > MAX_CACHE) answers.delete(answers.keys().next().value!)
  // A failed answer is not kept, so "Try again" really tries again.
  promise.catch(() => { if (answers.get(key) === promise) answers.delete(key) })
  return { promise, cached: false }
}
export const clearAiCache = () => answers.clear()

// The decisions worth asking the AI about: the ones the rules left open (Unclear or Missing). If the rules
// confirmed everything, the AI double-checks all of them instead.
export function openKeys(found: Finding[]): string[] {
  const open = found.filter(f => f.label !== 'confirmed').map(f => f.key)
  return open.length ? open : found.map(f => f.key)
}
export function reviewKey(text: string, s: AiSettings, keys: string[]): string {
  const { mode, models } = modelsFor('review', s)
  return hashKey(JSON.stringify(['review', maskPii(text).text, [...keys].sort(), mode, models]))
}
export const hasCachedReview = (text: string, s: AiSettings, keys: string[]) => answers.has(reviewKey(text, s, keys))

// Personal details are masked here, in the browser, so emails and phone numbers never leave it on the way to the AI.
// The AI answers with placeholders such as "[email 1]", and they are put back before anything is shown or checked.
// `masked` says what was hidden, for the notice ("2 email addresses and 1 phone number"), or '' when nothing was.
// `keys` limits the question to the decisions the rules left open, so the answer is short.
export async function aiReview(text: string, s: AiSettings, keys: string[] = []) {
  const { mode, models } = modelsFor('review', s)
  const m = maskPii(text)
  const { promise, cached } = once(reviewKey(text, s, keys), () => post({ task: 'review', text: m.text, mode, models, ...(keys.length ? { keys } : {}) }))
  const j = await promise
  const runs = (j.runs ?? []).map(r => (r.ok ? { ...r, result: unmaskPii(r.result, m.map) } : r))
  return { runs, skipped: j.skipped ?? [], masked: describeMasked(m.counts), cached, left: cached ? undefined : j.left ?? null }
}
export async function aiPolish(questions: string[], format: 'email' | 'chat', s: AiSettings) {
  const { models } = modelsFor('polish', s)
  // Mask all questions together, so the same email in two questions gets the same placeholder.
  const m: Masked = maskPii(questions.join('\n\u0000\n'))
  const qs = m.text.split('\n\u0000\n')
  const key = hashKey(JSON.stringify(['polish', qs, format, models]))
  const { promise, cached } = once(key, () => post({ task: 'polish', questions: qs, format, models }))
  const j = await promise
  const message = unmaskPii((j.result as { message?: unknown })?.message, m.map)
  if (typeof message !== 'string' || !message.trim()) { answers.delete(key); throw new Error('The AI answer was empty. Try again.') }
  return { message: message.trim(), model: j.model ?? '', skipped: j.skipped ?? [], masked: describeMasked(m.counts), cached }
}

// ---------- Checking answers ----------
// The quote check lives in aiCheck.ts (pure code, so scripts and tests can use it without the browser).
export { checkAiFindings } from './aiCheck'

// Several AIs working together: each answer is checked on its own, then suggestions are combined by how many
// models agree on the same decision and label. With "agree only", a suggestion needs more than half the models.
export function mergeRuns(text: string, runs: Run[], current: Finding[], agreeOnly: boolean) {
  const answered = runs.filter(r => r.ok)
  const byId = new Map<string, AiSuggestion>()
  let dropped = 0
  for (const run of answered) {
    const { suggestions, dropped: d } = checkAiFindings(text, run.result, current)
    dropped += d
    for (const s of suggestions) {
      const id = `${s.key}|${s.to}`
      const prev = byId.get(id)
      if (prev) { prev.votes++; prev.models.push(run.model); if (!prev.note && s.note) prev.note = s.note }
      else byId.set(id, { ...s, models: [run.model] })
    }
  }
  let suggestions = [...byId.values()].sort((a, b) => b.votes - a.votes)
  // One suggestion per decision: the label most models agreed on.
  const seen = new Set<string>()
  suggestions = suggestions.filter(s => (seen.has(s.key) ? false : (seen.add(s.key), true)))
  const hidden = agreeOnly && answered.length > 1 ? suggestions.filter(s => s.votes * 2 <= answered.length).length : 0
  if (agreeOnly && answered.length > 1) suggestions = suggestions.filter(s => s.votes * 2 > answered.length)
  // Fix ideas come from the same answer, so they cost no extra call: the first model that gave ideas for an item wins.
  const fixes: AiFix[] = []
  for (const run of answered) for (const f of aiFixesFrom(run.result, current)) if (!fixes.some(x => x.key === f.key)) fixes.push(f)
  return { suggestions, dropped, answered: answered.length, failed: runs.filter(r => !r.ok), hidden, fixes }
}
