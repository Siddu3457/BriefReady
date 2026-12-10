import { evaluate } from '../src/engine/evaluate'
import { HOLDOUT_KEY } from '../src/data/holdoutKey'
const r = evaluate(process.argv[2] === 'holdout' ? HOLDOUT_KEY : undefined)
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`
console.log(`Requests: ${r.requests}`)
console.log(`Invented quotes: ${r.inventedQuotes}`)
console.log(`Known gaps caught: ${r.gapsCaught}/${r.gapsKnown} (${pct(r.gapsCaught, r.gapsKnown)})`)
console.log(`Exact label accuracy: ${r.labelsCorrect}/${r.labelsChecked} (${pct(r.labelsCorrect, r.labelsChecked)})`)
console.log(`Wrongly Confirmed: ${r.wrongConfirmed}`)
for (const m of r.mismatches) console.log(`  ${m.id}: ${m.key} expected ${m.expected}, got ${m.got}${m.quote ? ` ("${m.quote}")` : ''}`)
