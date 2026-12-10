import { RULES, type Rule } from '../data/decisionsAndRules'
export type Label = 'confirmed' | 'unclear' | 'missing'
export interface Finding { key: string; name: string; label: Label; quote: string; fromReply?: boolean }
export const exists = (quote: string, text: string) => quote !== '' && text.includes(quote)
export const supports = (rule: Rule, quote: string, label: Label) =>
  !!(label === 'confirmed' ? rule.confirm : rule.vague ?? rule.confirm)?.test(quote) || (label === 'unclear' && !!rule.confirm?.test(quote))
const HEDGE = /\b(maybe|might|not sure|possibly|tbd|or so|no|not|don't)\b|\?/i
export function findOne(rule: Rule, text: string): Finding {
  const missing: Finding = { key: rule.key, name: rule.name, label: 'missing', quote: '' }
  let match = rule.confirm?.exec(text)
  let label: Label = 'confirmed'
  if (match) {
    const sentence = text.split(/(?<=[.!?\n])\s/).find(s => s.includes(match![0])) ?? ''
    if (HEDGE.test(sentence)) label = 'unclear'
  } else { match = rule.vague?.exec(text); label = 'unclear' }
  if (!match) return missing
  const quote = match[0].trim()
  return exists(quote, text) && supports(rule, quote, label) ? { ...missing, label, quote } : missing
}
export const analyze = (text: string) => RULES.map(rule => findOne(rule, text))
