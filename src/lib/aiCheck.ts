import type { Finding, Label } from '../engine/ruleEngine'

export type AiSuggestion = { key: string; name: string; from: Label; to: Label; quote: string; note: string; votes: number; models: string[] }

// Strip quotation marks or trailing punctuation a model may add around a phrase.
export const cleanQuote = (q: string) => q.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').replace(/[.,;:!?]+$/, '').trim()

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
    const q = typeof quote === 'string' ? cleanQuote(quote) : ''
    if (!q || !text.includes(q)) { dropped++; continue }
    // Only report what changes the review: a gap the AI can prove is stated, or a confirmed point it finds vague.
    const useful = (label === 'confirmed' && f.label !== 'confirmed') || (label === 'unclear' && f.label === 'missing') || (label === 'unclear' && f.label === 'confirmed' && q !== f.quote)
    if (useful) suggestions.push({ key, name: f.name, from: f.label, to: label, quote: q, note: typeof note === 'string' ? note.slice(0, 240) : '', votes: 1, models: [] })
  }
  return { suggestions, dropped }
}
