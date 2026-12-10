import { RULES } from '../data/decisionsAndRules'
import { findOne, type Finding } from './ruleEngine'
// `was` is the phrase the item was based on before the reply ('' when it was Missing), for the before/after view.
export interface Change { key: string; name: string; from: string; to: string; was: string; quote: string }
export function applyReply(findings: Finding[], reply: string) {
  const changes: Change[] = []
  const next = findings.map(f => {
    if (f.label === 'confirmed') return f
    const n = findOne(RULES.find(r => r.key === f.key)!, reply)
    if (n.label === 'missing' || (n.label === 'unclear' && f.label === 'unclear')) return f
    changes.push({ key: f.key, name: f.name, from: f.label, to: n.label, was: f.quote, quote: n.quote })
    return { ...n, fromReply: true }
  })
  return { findings: next, changes }
}
