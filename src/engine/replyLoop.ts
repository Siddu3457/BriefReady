import { RULES } from '../data/decisionsAndRules'
import { findOne, type Finding } from './ruleEngine'
export interface Change { name: string; from: string; to: string; quote: string }
export function applyReply(findings: Finding[], reply: string) {
  const changes: Change[] = []
  const next = findings.map(f => {
    if (f.label === 'confirmed') return f
    const n = findOne(RULES.find(r => r.key === f.key)!, reply)
    if (n.label === 'missing' || (n.label === 'unclear' && f.label === 'unclear')) return f
    changes.push({ name: f.name, from: f.label, to: n.label, quote: n.quote })
    return { ...n, fromReply: true }
  })
  return { findings: next, changes }
}
