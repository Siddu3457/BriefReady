import { RULES } from '../data/decisionsAndRules'
import { analyze, findOne, type Finding, type Label } from './ruleEngine'

// Whole-conversation analysis: split a pasted WhatsApp chat or email thread into messages, run the same rules on
// each message, merge the results, and flag decisions the client stated two different ways.
// Rule-based only. Every quote is checked to appear word for word in the pasted text.

export interface Message { n: number; author: string; when: string; body: string }
export interface Source { n: number; label: Label; quote: string }
export interface Conflict {
  key: string
  name: string
  // contradiction: two Confirmed statements disagree. possible: a hedged statement names a different value.
  kind: 'contradiction' | 'possible'
  // Oldest first. One option per value, citing the latest message that stated it.
  options: Source[]
  // The option in use: the latest statement, unless the user picked another. Null while the latest one is only a "maybe".
  chosen: Source | null
}
export interface ThreadResult {
  messages: Message[]
  findings: Finding[]
  sources: Record<string, Source[]>
  conflicts: Conflict[]
  // Authors whose messages were analysed ([] means all messages).
  counted: string[]
}

// ---------- Splitting ----------

const WA_IOS = /^\u200e?\[(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),? (\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s?[AaPp]\.?[Mm]\.?)?)\] ([^:\n]{1,40}?): ?(.*)$/
const WA_ANDROID = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}),? (\d{1,2}[:.]\d{2}(?:\s?[AaPp]\.?[Mm]\.?)?) [-–] ([^:\n]{1,40}?): ?(.*)$/
const EMAIL_FROM = /^\s*>*\s*From: ?(.*)$/i
const EMAIL_HEADER = /^\s*>*\s*(Sent|Date|To|Cc|Bcc|Subject|Reply-To): ?/i
const ON_WROTE = /^\s*>*\s*On (.+) wrote:\s*$/
const SEPARATOR = /^\s*(?:-{3,}|_{3,}|={3,}|-+ ?(?:Original|Forwarded) Message ?-+)\s*$/i
const SPEAKER = /^([A-Z][\w.'’-]*(?: [A-Z][\w.'’-]*){0,2}): (.+)$/
// "Budget: ₹30,000" is a field, not a speaker.
const NOT_SPEAKERS = new Set(['note', 'notes', 're', 'fw', 'fwd', 'ps', 'p.s', 'update', 'edit', 'summary', 'requirements', 'example', 'e.g', 'ie', 'i.e',
  ...RULES.flatMap(r => r.name.toLowerCase().split(/[ /]+/)), 'page', 'project', 'client name', 'deliverables', 'timeline', 'scope', 'price', 'cost', 'date', 'time', 'phone', 'email'])

// Names only: never carry an email address into the brief.
const displayName = (s: string) => s.replace(/<[^>]*>/g, '').replace(/\S+@\S+/g, '').replace(/^["'\s]+|["'\s,]+$/g, '').trim()

function finish(list: Message[]): Message[] {
  const seen = new Set<string>()
  const out: Message[] = []
  for (const m of list) {
    const body = m.body.replace(/^\n+|\s+$/g, '')
    // Email replies quote earlier messages in full; count each message once.
    const k = body.replace(/\s+/g, ' ').toLowerCase()
    if (!body || seen.has(k)) continue
    seen.add(k)
    out.push({ ...m, n: out.length + 1, body })
  }
  return out
}

function splitWhatsApp(lines: string[]): Message[] | null {
  const list: Message[] = []
  let hits = 0
  for (const line of lines) {
    const m = WA_IOS.exec(line) ?? WA_ANDROID.exec(line)
    if (m) { hits++; list.push({ n: 0, author: m[3].trim(), when: `${m[1]} ${m[2]}`, body: m[4] }); continue }
    if (list.length) list[list.length - 1].body += '\n' + line
  }
  return hits >= 2 ? list : null
}

function splitEmail(lines: string[]): Message[] | null {
  const list: Message[] = []
  let cur: Message | null = null
  let inHeader = false
  let boundaries = 0
  let firstHasHeader = false
  const start = (author: string, when = '') => { cur = { n: 0, author, when, body: '' }; list.push(cur); boundaries++ }
  for (const raw of lines) {
    const line = raw.replace(/^\s*(?:>\s?)+/, '')
    const from = EMAIL_FROM.exec(raw)
    const wrote = ON_WROTE.exec(raw)
    if (from) { if (!list.length) firstHasHeader = true; start(displayName(from[1])); inHeader = true; continue }
    if (wrote) {
      const parts = wrote[1].split(',')
      start(displayName(parts[parts.length - 1]), parts.slice(0, -1).join(',').trim())
      inHeader = false
      continue
    }
    if (SEPARATOR.test(raw)) { if (!list.length) firstHasHeader = true; start(''); inHeader = true; continue }
    if (inHeader) {
      const h = EMAIL_HEADER.exec(raw)
      if (h) { if (/^(sent|date)$/i.test(h[1]) && cur) (cur as Message).when = line.replace(EMAIL_HEADER, '').trim(); continue }
      if (!line.trim()) continue
      inHeader = false
    }
    if (!cur) start('')
    ;(cur as unknown as Message).body += '\n' + line
  }
  if (boundaries < 1 || list.filter(m => m.body.trim()).length < 2) return null
  return emailOrder(list, firstHasHeader)
}

const toTime = (when: string) => {
  const t = Date.parse(when.replace(/\bat\b/i, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim())
  return Number.isFinite(t) ? t : null
}
// Put email messages oldest first. Dates win when every message has one; otherwise a reply typed above
// the quoted history ("On … wrote:" or "From:" below it) means the thread reads newest first, so reverse it.
function emailOrder(list: Message[], firstHasHeader: boolean): Message[] {
  const real = list.filter(m => m.body.trim())
  const times = real.map(m => toTime(m.when))
  if (times.every(t => t !== null)) return real.map((m, i) => ({ m, t: times[i]!, i })).sort((a, b) => a.t - b.t || a.i - b.i).map(x => x.m)
  return firstHasHeader ? real : [...real].reverse()
}

function splitSpeakers(lines: string[]): Message[] | null {
  const names = new Map<string, number>()
  for (const line of lines) {
    const m = SPEAKER.exec(line)
    if (m && !NOT_SPEAKERS.has(m[1].toLowerCase())) names.set(m[1], (names.get(m[1]) ?? 0) + 1)
  }
  // At least two people, one of them speaking twice, before plain "Name: text" lines count as a chat.
  if (names.size < 2 || ![...names.values()].some(c => c >= 2)) return null
  const list: Message[] = []
  for (const line of lines) {
    const m = SPEAKER.exec(line)
    if (m && names.has(m[1])) { list.push({ n: 0, author: m[1], when: '', body: m[2] }); continue }
    if (list.length) list[list.length - 1].body += '\n' + line
    else if (line.trim()) list.push({ n: 0, author: '', when: '', body: line })
  }
  return list
}

export const normalise = (text: string) => text.replace(/\r\n?/g, '\n')

// Returns the messages of a pasted conversation, or a single message when no conversation format is found.
export function splitThread(text: string): Message[] {
  const lines = normalise(text).split('\n')
  const list = splitWhatsApp(lines) ?? splitEmail(lines) ?? splitSpeakers(lines)
  const out = list ? finish(list) : []
  return out.length >= 2 ? out : [{ n: 1, author: '', when: '', body: normalise(text).trim() }]
}

// ---------- Comparable values ----------

const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20 }
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORD_NUM[s.toLowerCase()])

// A value two quotes can be compared on, or null when the quote cannot be compared reliably.
// Values only compare within the same kind: "15 January" and "in 2 weeks" are never called a contradiction.
export function valueOf(key: string, quote: string): string | null {
  const q = quote.toLowerCase()
  if (key === 'budget') {
    const m = /(\d(?:[\d,]*\d)?(?:\.\d+)?)\s?(k|lakhs?|lacs?)?\b/.exec(q)
    if (!m) return null
    let n = Number(m[1].replace(/,/g, ''))
    if (m[2] === 'k') n *= 1000
    else if (m[2]) n *= 100000
    return Number.isFinite(n) ? `amount:${Math.round(n)}` : null
  }
  if (key === 'pages' || key === 'revisions') {
    if (key === 'pages' && /single[- ]page|one[- ]pager/.test(q)) return 'n:1'
    const m = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\b/.exec(q)
    return m && num(m[1]) !== undefined ? `n:${num(m[1])}` : null
  }
  if (key === 'deadline') {
    const dm = /\b(\d{1,2})(?:st|nd|rd|th)? (?:of )?([a-z]{3})[a-z]*\b/.exec(q) ?? null
    const md = /\b([a-z]{3})[a-z]* (\d{1,2})(?:st|nd|rd|th)?\b/.exec(q)
    if (dm && MONTHS.includes(dm[2])) return `date:${MONTHS.indexOf(dm[2]) + 1}-${Number(dm[1])}`
    if (md && MONTHS.includes(md[1])) return `date:${MONTHS.indexOf(md[1]) + 1}-${Number(md[2])}`
    const sl = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/.exec(q)
    if (sl) return `numeric:${Number(sl[1])}/${Number(sl[2])}/${sl[3].slice(-2)}`
    const rel = /\b(?:in|within) (\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty) (day|week|month)s?\b/.exec(q)
    if (rel && num(rel[1]) !== undefined) return `span:${num(rel[1])! * (rel[2] === 'day' ? 1 : rel[2] === 'week' ? 7 : 30)}`
    const day = /\bby (?:next )?(mon|tue|wed|thu|fri|sat|sun)/.exec(q)
    if (day) return `weekday:${day[1]}${/next/.test(q) ? '+' : ''}`
    return null
  }
  return null
}
export const COMPARABLE = ['budget', 'deadline', 'pages', 'revisions']

// ---------- Merging ----------

const distinct = (qs: string[]) => qs.filter((q, i) => q && qs.findIndex(x => x.toLowerCase() === q.toLowerCase()) === i)

export function analyzeThread(text: string, client?: string[]): ThreadResult {
  const all = normalise(text)
  const messages = splitThread(all)
  const authors = [...new Set(messages.map(m => m.author).filter(Boolean))]
  const counted = client?.length ? client.filter(a => authors.includes(a)) : []
  const use = counted.length ? messages.filter(m => !m.author || counted.includes(m.author)) : messages
  const sources: Record<string, Source[]> = {}
  const conflicts: Conflict[] = []
  const findings = RULES.map((rule): Finding => {
    const base: Finding = { key: rule.key, name: rule.name, label: 'missing', quote: '' }
    const list = use.map(m => ({ n: m.n, f: findOne(rule, m.body) }))
      .filter(x => x.f.label !== 'missing')
      .flatMap(x => [x.f.quote, ...(x.f.also ?? [])].map(q => ({ n: x.n, label: x.f.label, quote: q })))
      // Never cite a phrase that is not in what the user pasted.
      .filter(s => s.quote && all.includes(s.quote))
    sources[rule.key] = list
    if (!list.length) return base
    const confirmed = list.filter(s => s.label === 'confirmed')
    if (COMPARABLE.includes(rule.key)) {
      const valued = list.map(s => ({ s, v: valueOf(rule.key, s.quote) })).filter(x => x.v)
      const kinds = new Map<string, typeof valued>()
      for (const x of valued) { const k = x.v!.split(':')[0]; kinds.set(k, [...(kinds.get(k) ?? []), x]) }
      for (const group of kinds.values()) {
        const values = new Set(group.map(x => x.v))
        if (values.size < 2 || !group.some(x => x.s.label === 'confirmed')) continue
        // One option per value, citing the latest message that stated it.
        const options = [...values].map(v => group.filter(x => x.v === v).at(-1)!.s).sort((a, b) => a.n - b.n)
        const kind = group.every(x => x.s.label === 'confirmed') ? 'contradiction' : 'possible'
        // The latest statement wins, unless it was only a "maybe": then the client still has to say which stands.
        const latest = options[options.length - 1]
        const chosen = latest.label === 'confirmed' ? latest : null
        conflicts.push({ key: rule.key, name: rule.name, kind, options, chosen })
        return chosen
          ? { ...base, label: 'confirmed', quote: chosen.quote }
          : { ...base, label: 'unclear', quote: latest.quote, also: options.slice(0, -1).map(o => o.quote).reverse() }
      }
    }
    if (confirmed.length) {
      const qs = distinct(confirmed.map(s => s.quote))
      return { ...base, label: 'confirmed', quote: qs[0], ...(qs.length > 1 ? { also: qs.slice(1, 4) } : {}) }
    }
    const qs = distinct(list.map(s => s.quote).reverse())
    return { ...base, label: 'unclear', quote: qs[0], ...(qs.length > 1 ? { also: qs.slice(1, 4) } : {}) }
  })
  return { messages, findings, sources, conflicts, counted }
}

export const isThread = (text: string) => splitThread(text).length >= 2

// Single messages keep the original engine exactly; conversations go through the merge.
export function analyzeAny(text: string, client?: string[]) {
  return isThread(text) ? analyzeThread(text, client) : { messages: [], findings: analyze(text), sources: {}, conflicts: [], counted: [] } as ThreadResult
}

export const messageLabel = (m: Message | undefined, n: number) =>
  `Message ${n}${m?.author ? `, ${m.author}` : ''}${m?.when ? `, ${m.when}` : ''}`

// Questions only for conflicts still open (the latest statement was a "maybe").
export const openConflicts = (cs: Conflict[]) => cs.filter(c => !c.chosen)

export function conflictQuestion(c: Conflict, messages: Message[]): string {
  const said = c.options.map(o => `“${o.quote}” (${messageLabel(messages.find(m => m.n === o.n), o.n)})`).join(' and later ')
  return `You said ${said}. Which ${c.name.toLowerCase()} stands?`
}

// Picking one side of a conflict: that quote becomes the Confirmed answer.
export function resolveConflict(findings: Finding[], c: Conflict, pick: Source): Finding[] {
  return findings.map(f => f.key === c.key ? { key: f.key, name: f.name, label: 'confirmed', quote: pick.quote } : f)
}
export const choose = (cs: Conflict[], c: Conflict, pick: Source) => cs.map(x => x.key === c.key ? { ...x, chosen: pick } : x)
