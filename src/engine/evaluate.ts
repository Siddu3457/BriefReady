import { ANSWER_KEY, type KeyedRequest } from '../data/answerKey'
import { DECISIONS } from '../data/decisionsAndRules'
import { analyze, type Label } from './ruleEngine'

export interface Miss { id: string; key: string; expected: Label; got: Label; quote: string }
export interface Report {
  requests: number
  inventedQuotes: number
  gapsKnown: number
  gapsCaught: number
  labelsChecked: number
  labelsCorrect: number
  wrongConfirmed: number
  mismatches: Miss[]
}

// A "gap" is a decision the request leaves Unclear or Missing. It is "caught" when the engine does not call it Confirmed.
export function evaluate(set: KeyedRequest[] = ANSWER_KEY): Report {
  const rep: Report = { requests: set.length, inventedQuotes: 0, gapsKnown: 0, gapsCaught: 0, labelsChecked: 0, labelsCorrect: 0, wrongConfirmed: 0, mismatches: [] }
  const keys = ['deliverable', 'style', ...DECISIONS.map(d => d.key)]
  for (const item of set) {
    const found = analyze(item.text)
    for (const f of found) {
      for (const q of [f.quote, ...(f.also ?? [])]) if (q && !item.text.includes(q)) rep.inventedQuotes++
    }
    for (const key of keys) {
      const expected: Label = item.expect[key] ?? 'missing'
      const f = found.find(x => x.key === key)!
      rep.labelsChecked++
      if (f.label === expected) rep.labelsCorrect++
      else rep.mismatches.push({ id: item.id, key, expected, got: f.label, quote: f.quote })
      if (key !== 'deliverable' && key !== 'style' && expected !== 'confirmed') {
        rep.gapsKnown++
        if (f.label !== 'confirmed') rep.gapsCaught++
      }
      if (f.label === 'confirmed' && expected !== 'confirmed') rep.wrongConfirmed++
    }
  }
  return rep
}
