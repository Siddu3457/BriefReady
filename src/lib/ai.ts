import type { Finding, Label } from '../engine/ruleEngine'

// Optional AI assist through our own /api/ai route. The Gemini key lives on the server; the browser never sees it.
// Nothing is sent until the user presses an AI button, and every quote the AI returns is checked against the message.

export type AiStatus = { enabled: boolean; model: string | null }
export type AiSuggestion = { key: string; name: string; from: Label; to: Label; quote: string; note: string }

export async function aiStatus(): Promise<AiStatus> {
  try {
    const r = await fetch('/api/ai', { headers: { accept: 'application/json' } })
    if (!r.ok) return { enabled: false, model: null }
    const j = await r.json() as Partial<AiStatus>
    return { enabled: !!j.enabled, model: j.model ?? null }
  } catch { return { enabled: false, model: null } }
}

async function post<T>(payload: object): Promise<T> {
  let r: Response
  try {
    r = await fetch('/api/ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
  } catch { throw new Error('Could not reach the AI service. Check your connection and try again.') }
  const j = await r.json().catch(() => ({})) as { error?: string; result?: T }
  if (!r.ok || j.result === undefined) throw new Error(j.error ?? 'The AI service did not answer. Try again.')
  return j.result
}

export const aiReview = (text: string) => post<unknown>({ task: 'review', text })
export async function aiPolish(questions: string[], format: 'email' | 'chat'): Promise<string> {
  const r = await post<{ message?: unknown }>({ task: 'polish', questions, format })
  if (typeof r?.message !== 'string' || !r.message.trim()) throw new Error('The AI answer was empty. Try again.')
  return r.message.trim()
}

// Strip quotation marks or trailing punctuation the model may add around a phrase.
const clean = (q: string) => q.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/[.,;:!?]+$/, '').trim()

// The same rule the engine follows: a quote counts only if it is really in the client's message.
// Returns the suggestions that add something to the current review, and how many answers were dropped.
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
    if (useful) suggestions.push({ key, name: f.name, from: f.label, to: label, quote: q, note: typeof note === 'string' ? note.slice(0, 240) : '' })
  }
  return { suggestions, dropped }
}
