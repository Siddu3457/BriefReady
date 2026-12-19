import { DECISIONS } from '../data/decisionsAndRules'
import { HINDI_RULES } from '../data/hindiRules'

// A light sanity check before words are confirmed as the answer to a field. It only blocks picks that
// plainly cannot answer it ("gallery" as a Deadline). Anything that could be a real answer passes.
const TIME = /\b(today|tonight|tomorrow|tmrw|asap|soon|urgent(ly)?|quick(ly)?|rush(ed)?|immediately|deadline|launch|date|day|days|week|weeks|month|months|year|hours?|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|eod|end of|before|by|within|kal|aaj|parso|hafte|hafta|mahine|mahina|jaldi|din|tareekh)\b|\d|[\u0900-\u097F]/i
const MONEYISH = /\d|₹|\$|€|£|\b(budget|rs|inr|usd|rupees?|rupaye|dollars?|lakhs?|lacs?|hazaar|hazar|cheap|affordable|free|price|cost|paise|sasta|saste|expensive)\b|[\u0900-\u097F]/i

const test = (re: RegExp | undefined, s: string) => !!re && new RegExp(re.source, re.flags.replace('g', '')).test(s)

export function plausibleProblem(key: string, name: string, quote: string): string | null {
  const q = quote.trim()
  if (key !== 'deadline' && key !== 'budget') return null
  const rule = DECISIONS.find(d => d.key === key)
  const hi = HINDI_RULES[key]
  if (test(rule?.confirm, q) || test(rule?.vague, q) || test(hi?.confirm, q) || test(hi?.vague, q)) return null
  if (key === 'deadline') return TIME.test(q) ? null : `“${q}” doesn’t look like a date or deadline. Pick words such as “by 15 January”, “next week” or “ASAP”, or choose a different field.`
  return MONEYISH.test(q) ? null : `“${q}” doesn’t look like a budget. Pick an amount such as “₹30,000” or “around 2 lakh”, or choose a different field.`
}
