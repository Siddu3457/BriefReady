import { evaluate } from '../src/engine/evaluate'
import { HOLDOUT_KEY } from '../src/data/holdoutKey'
import { HINDI_HOLDOUT_KEY, HINDI_KEY } from '../src/data/hindiKey'
// npm run accuracy [holdout | hindi | hindi-holdout]
const SETS = { holdout: HOLDOUT_KEY, hindi: HINDI_KEY, 'hindi-holdout': HINDI_HOLDOUT_KEY }
const r = evaluate(SETS[process.argv[2] as keyof typeof SETS])
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`
console.log(`Requests: ${r.requests}`)
console.log(`Invented quotes: ${r.inventedQuotes}`)
console.log(`Known gaps caught: ${r.gapsCaught}/${r.gapsKnown} (${pct(r.gapsCaught, r.gapsKnown)})`)
console.log(`Exact label accuracy: ${r.labelsCorrect}/${r.labelsChecked} (${pct(r.labelsCorrect, r.labelsChecked)})`)
console.log(`Wrongly Confirmed: ${r.wrongConfirmed}`)
for (const m of r.mismatches) console.log(`  ${m.id}: ${m.key} expected ${m.expected}, got ${m.got}${m.quote ? ` ("${m.quote}")` : ''}`)
