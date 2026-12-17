import { RULES } from '../data/decisionsAndRules'
import type { Finding } from './ruleEngine'

export type Priority = 'High' | 'Medium' | 'Low'
export interface Question { key: string; name: string; text: string; score: number; priority: Priority; unclear: boolean; impact: string }
export type Channel = 'email' | 'chat'

// How much an unanswered decision moves each of scope, cost and timeline (0 = not at all, 3 = a lot).
// A budget caps what can be built, so it moves scope as well as cost.
const EFFECT: Record<string, [scope: number, cost: number, time: number]> = {
  pages: [3, 3, 2], features: [3, 3, 2], deadline: [1, 1, 3], budget: [2, 3, 1], done: [2, 2, 2], content: [1, 2, 3],
  revisions: [1, 3, 2], approvals: [1, 1, 3], brand: [2, 1, 1], hosting: [1, 2, 1], mobile: [2, 2, 1],
  maintenance: [0, 3, 0], accessibility: [2, 1, 0], style: [2, 1, 1],
}
const WEIGHT = { scope: 3, cost: 2, time: 3 }
// Wording the client already used is a risk of silent assumption, so an Unclear item ranks higher than the same item Missing.
const UNCLEAR_BONUS = 3
export const HIGH = 16
export const MEDIUM = 12

export const score = (key: string, unclear: boolean): number => {
  const [s, c, t] = EFFECT[key] ?? [0, 0, 0]
  return s * WEIGHT.scope + c * WEIGHT.cost + t * WEIGHT.time + (unclear ? UNCLEAR_BONUS : 0)
}
const priorityOf = (n: number): Priority => (n >= HIGH ? 'High' : n >= MEDIUM ? 'Medium' : 'Low')
const effectNames = (key: string) => {
  const [s, c, t] = EFFECT[key] ?? [0, 0, 0]
  // Only list the areas an answer moves a lot, otherwise every question would say "scope, cost, timeline"
  return [s >= 2 && 'scope', c >= 2 && 'cost', t >= 2 && 'timeline'].filter(Boolean).join(', ')
}

// "You said “quickly” — what is the delivery date, and is it fixed?"
export function questionText(base: string, quotes: string[]): string {
  if (!quotes.length) return base
  const said = quotes.map(q => `“${q}”`).join(' and ')
  return `You said ${said}. ${base}`
}

// Ranked questions for everything that is not Confirmed. Style is only asked about when the client used vague style words.
// `override` replaces a question's text, e.g. "Which budget stands?" when a conversation gave two answers.
export function rankQuestions(findings: Finding[], max = 8, override: Record<string, string> = {}): Question[] {
  const out: Question[] = []
  for (const f of findings) {
    const rule = RULES.find(r => r.key === f.key)
    if (!rule?.question || !(f.key in EFFECT) || f.label === 'confirmed') continue
    if (f.key === 'style' && f.label === 'missing') continue
    const unclear = f.label === 'unclear'
    const n = score(f.key, unclear)
    out.push({ key: f.key, name: f.name, text: override[f.key] ?? questionText(rule.question, unclear ? [f.quote, ...(f.also ?? [])].filter(Boolean) : []), score: n, priority: priorityOf(n), unclear, impact: effectNames(f.key) })
  }
  // Ties keep the order of the rule list, so results are stable.
  return out.map((q, i) => ({ q, i })).sort((a, b) => b.q.score - a.q.score || a.i - b.i).map(x => x.q).slice(0, max)
}

// name: the client's name when the brief belongs to a saved client. Built in the browser only, never sent to the AI.
export function formatMessage(texts: string[], channel: Channel, name = ''): string {
  const list = texts.map((t, i) => `${i + 1}. ${t}`).join('\n')
  const who = name.replace(/\s+/g, ' ').trim()
  return channel === 'chat'
    ? `Hi${who ? ` ${who}` : ''}! A few quick questions before I start:\n\n${list}`
    : `Subject: ${EMAIL_SUBJECT}\n\nHello${who ? ` ${who}` : ''},\n\nCould you confirm these points?\n\n${list}\n\nThank you.`
}

export const EMAIL_SUBJECT = 'A few details before I start'

// A mailto: link that opens the user's email app with the address, subject and questions filled in.
export function mailtoLink(to: string, message: string): string {
  const m = message.match(/^Subject: (.*)\n\n([\s\S]*)$/)
  const subject = m ? m[1] : EMAIL_SUBJECT
  const body = m ? m[2] : message
  return `mailto:${encodeURIComponent(to.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
