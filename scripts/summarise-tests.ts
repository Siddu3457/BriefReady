// Summarises the filled-in test sheets in docs/testing. Usage: npm run summarise [userCsv] [chatbotCsv]
import { existsSync, readFileSync } from 'node:fs'

// Minimal CSV reader: handles quoted fields, commas and doubled quotes inside quotes, and CRLF.
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row) }
  const [head, ...body] = rows.filter(r => r.some(x => x.trim() !== ''))
  if (!head) return []
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])))
}

const nums = (rows: Record<string, string>[], k: string) => rows.map(r => r[k]).filter(v => v !== '' && !isNaN(Number(v))).map(Number)
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
const median = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
const f = (n: number, d = 1) => (isNaN(n) ? 'n/a' : n.toFixed(d))
const count = (rows: Record<string, string>[], k: string, v: string) => rows.filter(r => r[k].toLowerCase() === v).length

export function summariseUsers(rows: Record<string, string>[]): string[] {
  const n = rows.length
  if (!n) return ['User tests: no rows yet.']
  const out = [`User tests: ${n} tester${n === 1 ? '' : 's'}${n < 5 ? '  (plan asks for 5 or more)' : ''}`]
  const t = nums(rows, 'task_a_time_to_first_review_sec')
  out.push(`  First review in 60 s or less: ${t.filter(x => x <= 60).length} of ${t.length} timed (median ${f(median(t), 0)} s)`)
  const small = count(rows, 'would_send_questions', 'yes_small'), big = count(rows, 'would_send_questions', 'yes_big'), no = count(rows, 'would_send_questions', 'no')
  out.push(`  Would send the questions: ${small} with small edits, ${big} after big changes, ${no} no  (target: at least 4 of 5 with small edits; here ${small} of ${n}, ${n >= 5 && small / n >= 0.8 ? 'target met' : 'target not met or too few testers'})`)
  const w = nums(rows, 'wrongly_confirmed_count')
  out.push(`  Items wrongly shown as Confirmed: ${w.reduce((a, b) => a + b, 0)} in total, ${w.filter(x => x > 0).length} of ${w.length} testers saw at least one`)
  out.push(`  Labels matched reading (1-5): mean ${f(mean(nums(rows, 'labels_match_1to5')))} · Useful (1-5): mean ${f(mean(nums(rows, 'usefulness_1to5')))} · Easy (1-5): mean ${f(mean(nums(rows, 'ease_1to5')))}`)
  out.push(`  Would use before quoting: ${count(rows, 'would_use_before_quoting', 'yes')} yes, ${count(rows, 'would_use_before_quoting', 'maybe')} maybe, ${count(rows, 'would_use_before_quoting', 'no')} no`)
  return out
}

export function summariseChatbots(rows: Record<string, string>[]): string[] {
  if (!rows.length) return ['Chatbot comparison: no rows yet.']
  const out = [`Chatbot comparison: ${rows.length} row${rows.length === 1 ? '' : 's'}`]
  for (const bot of [...new Set(rows.map(r => r.chatbot))]) {
    const mine = rows.filter(r => r.chatbot === bot)
    const per = mine.map(r => { const a = nums([r], 'invented_rater1'), b = nums([r], 'invented_rater2'); return mean([...a, ...b]) }).filter(x => !isNaN(x))
    out.push(`  ${bot}: ${f(per.reduce((a, b) => a + b, 0))} invented details over ${mine.length} request${mine.length === 1 ? '' : 's'} (mean ${f(mean(per))} per request, range ${per.length ? Math.min(...per) + '-' + Math.max(...per) : 'n/a'}), ${nums(mine, 'flagged_assumptions').reduce((a, b) => a + b, 0)} flagged assumptions`)
  }
  // BriefReady's numbers are the same on every row of a request, so count each request once.
  const once = [...new Map(rows.map(r => [r.sample, r])).values()]
  const inv = nums(once, 'briefready_invented_quotes')
  out.push(`  BriefReady on the same ${once.length} request${once.length === 1 ? '' : 's'}: ${inv.reduce((a, b) => a + b, 0)} invented quotes; ${nums(once, 'briefready_confirmed').reduce((a, b) => a + b, 0)} Confirmed items and ${nums(once, 'briefready_tbc').reduce((a, b) => a + b, 0)} fields left "To be confirmed"`)
  return out
}

const read = (p: string) => (existsSync(p) ? parseCsv(readFileSync(p, 'utf8')) : [])
if (process.argv[1]?.endsWith('summarise-tests.ts')) {
  const [u = 'docs/testing/user-test-results.csv', c = 'docs/testing/chatbot-comparison.csv'] = process.argv.slice(2)
  console.log([...summariseUsers(read(u)), '', ...summariseChatbots(read(c))].join('\n'))
}
