import { RULES, type Rule } from '../data/decisionsAndRules'
import { HINDI_RULES, FLEX_AFTER_HI, HEDGE_AFTER_HI, HEDGE_BEFORE_HI, isDevanagari } from '../data/hindiRules'
export type Label = 'confirmed' | 'unclear' | 'missing'
// `quote` is the main cited phrase. `also` holds further vague phrases for the same item (e.g. "simple" and "clean").
// `lang` is set when a Hindi (Devanagari) or Hinglish (Hindi in Latin letters) rule made the finding.
export type RuleLang = 'hindi' | 'hinglish'
export interface Finding { key: string; name: string; label: Label; quote: string; also?: string[]; fromReply?: boolean; lang?: RuleLang }
export const exists = (quote: string, text: string) => quote !== '' && text.includes(quote)
export const supports = (rule: Rule, quote: string, label: Label) =>
  !!(label === 'confirmed' ? rule.confirm : rule.vague ?? rule.confirm)?.test(quote) || (label === 'unclear' && !!rule.confirm?.test(quote))

// Hedge words only count when they sit next to the matched phrase, not anywhere in a long sentence.
const HEDGE_BEFORE = /\b(maybe|might|not sure|possibly|perhaps|tbd|not|no(?! later| more| less)|don't|around|approx\w*|roughly|about)\b/i
const HEDGE_AFTER = /^[^.!\n]{0,15}?(\?|\b(or so|tbd|or more|maybe)\b)/i
const SENTENCE_END = ['. ', '! ', '? ', '\n', ', ', '; ', '।']

function isHedged(text: string, index: number, matched: string): boolean {
  let before = text.slice(Math.max(0, index - 20), index)
  const cut = Math.max(...SENTENCE_END.map(s => before.lastIndexOf(s)))
  if (cut >= 0) before = before.slice(cut + 1)
  const after = text.slice(index + matched.length, index + matched.length + 20)
  const longAfter = text.slice(index + matched.length, index + matched.length + 40)
  return HEDGE_BEFORE.test(before) || HEDGE_AFTER.test(after) || HEDGE_BEFORE_HI.test(before) || HEDGE_AFTER_HI.test(after) || FLEX_AFTER_HI.test(longAfter)
}

function vaguePhrases(rule: Rule, text: string): string[] {
  if (!rule.vague) return []
  const all = [...text.matchAll(new RegExp(rule.vague.source, rule.vague.flags.replace('g', '') + 'g'))].map(m => m[0].trim())
  return all.filter((p, i) => p && all.findIndex(q => q.toLowerCase() === p.toLowerCase()) === i)
}

function match(rule: Rule, text: string, name = rule.name): Finding {
  const missing: Finding = { key: rule.key, name, label: 'missing', quote: '' }
  const hit = rule.confirm?.exec(text)
  if (hit) {
    const quote = hit[0].trim()
    const label: Label = isHedged(text, hit.index, hit[0]) ? 'unclear' : 'confirmed'
    return exists(quote, text) && supports(rule, quote, label) ? { ...missing, label, quote } : missing
  }
  const phrases = vaguePhrases(rule, text).filter(p => exists(p, text) && supports(rule, p, 'unclear'))
  if (!phrases.length) return missing
  const finding: Finding = { ...missing, label: 'unclear', quote: phrases[0] }
  if (phrases.length > 1) finding.also = phrases.slice(1, 4)
  return finding
}
// English first. A Hindi/Hinglish rule is used only when it does better: it confirms what English
// left open, or it finds a vague mention where English found nothing.
export function findOne(rule: Rule, text: string): Finding {
  const en = match(rule, text)
  const alt = HINDI_RULES[rule.key]
  if (en.label === 'confirmed' || !alt) return en
  const hi = match(alt, text, rule.name)
  if (hi.label === 'confirmed' || (hi.label === 'unclear' && en.label === 'missing')) return { ...hi, lang: isDevanagari(hi.quote) ? 'hindi' : 'hinglish' }
  return en
}
export const analyze = (text: string) => RULES.map(rule => findOne(rule, text))
