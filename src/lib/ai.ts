import { useEffect, useState } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import { authConfigured, getSupabase } from './supabase'

// Optional AI assist through our own /api/ai route. Keys live on the server; the browser never sees them.
// Nothing is sent until the user presses an AI button, and every quote an AI returns is checked against the message.

export type ProviderId = 'gemini' | 'groq' | 'openrouter'
export type ProviderInfo = { id: ProviderId; name: string; connected: boolean; keyVar: string; signup: string }
export type AiStatus = { enabled: boolean; model: string | null; auto: string[]; providers: ProviderInfo[] }
export type ModelInfo = { id: string; provider: ProviderId; label: string; context?: number }
export type Run = { model: string; ok: boolean; result?: unknown; error?: string }
export type AiSuggestion = { key: string; name: string; from: Label; to: Label; quote: string; note: string; votes: number; models: string[] }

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
    return { enabled: !!j.enabled, model: j.model ?? null, auto: j.auto ?? [], providers: j.providers ?? [] }
  } catch { return off }
}
export async function aiModels(): Promise<{ models: ModelInfo[]; errors: Record<string, string> }> {
  const r = await fetch('/api/ai?list=1', { headers: await authHeaders() })
  if (!r.ok) throw new Error(r.status === 401 ? 'Sign in to see the model list.' : 'Could not load the model list.')
  return r.json()
}

type Reply = { model?: string; result?: unknown; runs?: Run[]; skipped?: { model: string; error: string }[]; error?: string }
async function post(payload: object): Promise<Reply> {
  let r: Response
  try {
    r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(payload) })
  } catch { throw new Error('Could not reach the AI service. Check your connection and try again.') }
  const j = await r.json().catch(() => ({})) as Reply
  if (!r.ok) throw new Error(j.error ?? 'The AI service did not answer. Try again.')
  return j
}

// Which models to send, from the settings. The server adds the automatic defaults as backups.
export function modelsFor(task: 'review' | 'polish', s: AiSettings): { mode: 'single' | 'team'; models: string[] } {
  if (task === 'review' && s.mode === 'team' && s.team.length) return { mode: 'team', models: s.team.slice(0, MAX_TEAM) }
  if (task === 'review' && s.mode === 'team') return { mode: 'team', models: [] }
  const pick = s.mode === 'choose' ? s[task] : null
  return { mode: 'single', models: pick ? [pick] : [] }
}

export async function aiReview(text: string, s: AiSettings) {
  const { mode, models } = modelsFor('review', s)
  const j = await post({ task: 'review', text, mode, models })
  return { runs: j.runs ?? [], skipped: j.skipped ?? [] }
}
export async function aiPolish(questions: string[], format: 'email' | 'chat', s: AiSettings) {
  const { models } = modelsFor('polish', s)
  const j = await post({ task: 'polish', questions, format, models })
  const message = (j.result as { message?: unknown })?.message
  if (typeof message !== 'string' || !message.trim()) throw new Error('The AI answer was empty. Try again.')
  return { message: message.trim(), model: j.model ?? '', skipped: j.skipped ?? [] }
}

// ---------- Checking answers ----------
// Strip quotation marks or trailing punctuation a model may add around a phrase.
const clean = (q: string) => q.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/[.,;:!?]+$/, '').trim()

// The same rule the engine follows: a quote counts only if it is really in the client's message.
export function checkAiFindings(text: string, raw: unknown, current: Finding[]): { suggestions: AiSuggestion[]; dropped: number } {
  const list = (raw as { findings?: unknown })?.findings
  if (!Array.isArray(list)) return { suggestions: [], dropped: 0 }
  const byKey = new Map(current.map(f => [f.key, f]))
  const seen = new Set<string>()
  const suggestions: AiSuggestion[] = []
  let dropped = 0
  for (const item of list) {
    const { key, label, quote, note } = (item ?? {}) as { key?: unknown; label?: unknown; quote?: unknown; note?: unknown }
    if (typeof key !== 'string' || seen.has(key)) continue
    const f = byKey.get(key)
    if (!f || (label !== 'confirmed' && label !== 'unclear' && label !== 'missing')) continue
    seen.add(key)
    if (label === 'missing') continue
    const q = typeof quote === 'string' ? clean(quote) : ''
    if (!q || !text.includes(q)) { dropped++; continue }
    // Only report what changes the review: a gap the AI can prove is stated, or a confirmed point it finds vague.
    const useful = (label === 'confirmed' && f.label !== 'confirmed') || (label === 'unclear' && f.label === 'missing') || (label === 'unclear' && f.label === 'confirmed' && q !== f.quote)
    if (useful) suggestions.push({ key, name: f.name, from: f.label, to: label, quote: q, note: typeof note === 'string' ? note.slice(0, 240) : '', votes: 1, models: [] })
  }
  return { suggestions, dropped }
}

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
  return { suggestions, dropped, answered: answered.length, failed: runs.filter(r => !r.ok), hidden }
}
