import { describe, expect, it } from 'vitest'
import { THREAD_KEY } from '../data/threadSamples'
import { ANSWER_KEY } from '../data/answerKey'
import { HOLDOUT_KEY } from '../data/holdoutKey'
import { MESSY_KEY } from '../data/messyKey'
import { SAMPLES, SAMPLE_REPLY } from '../data/decisionsAndRules'
import { analyze } from './ruleEngine'
import { analyzeAny, analyzeThread, choose, conflictQuestion, isThread, openConflicts, resolveConflict, splitThread, valueOf } from './thread'
import { rankQuestions } from './questions'

describe('labelled conversations', () => {
  for (const t of THREAD_KEY) {
    describe(t.id, () => {
      const r = analyzeThread(t.text, t.client)
      it(`splits into ${t.messages} message(s)`, () => expect(splitThread(t.text).length).toBe(t.messages))
      it('flags exactly the expected conflicts', () =>
        expect(r.conflicts.map(c => ({ key: c.key, kind: c.kind }))).toEqual(t.messages > 1 ? t.conflicts : []))
      it('gives the expected merged labels', () => {
        const got = Object.fromEntries(Object.keys(t.expect).map(k => [k, (t.messages > 1 ? r.findings : analyze(t.text)).find(f => f.key === k)!.label]))
        expect(got).toEqual(t.expect)
      })
      it('cites every quote word for word, from the message it names', () => {
        for (const f of r.findings) for (const q of [f.quote, ...(f.also ?? [])]) if (q) expect(t.text).toContain(q)
        for (const list of Object.values(r.sources)) for (const s of list) expect(r.messages.find(m => m.n === s.n)!.body).toContain(s.quote)
        for (const c of r.conflicts) for (const o of c.options) expect(r.messages.find(m => m.n === o.n)!.body).toContain(o.quote)
      })
      if (t.wins) it('uses the latest Confirmed statement by default', () => {
        for (const [key, q] of Object.entries(t.wins!)) expect(r.conflicts.find(c => c.key === key)!.chosen?.quote ?? null, key).toBe(q)
      })
      if (t.from) it('takes each Confirmed quote from the right message', () => {
        for (const [key, n] of Object.entries(t.from!)) {
          const f = r.findings.find(x => x.key === key)!
          const src = r.sources[key].find(s => s.quote === f.quote && s.label === 'confirmed')
          expect(src?.n, key).toBe(n)
        }
      })
    })
  }
})

describe('single messages are unchanged', () => {
  const singles = [...ANSWER_KEY, ...HOLDOUT_KEY, ...MESSY_KEY].map(x => x.text).concat(Object.values(SAMPLES), SAMPLE_REPLY)
  it('no labelled single request is read as a conversation', () => {
    for (const s of singles) expect(isThread(s), s.slice(0, 60)).toBe(false)
  })
  it('analyzeAny gives exactly the single-message result', () => {
    for (const s of singles) expect(analyzeAny(s).findings).toEqual(analyze(s))
  })
})

describe('comparable values', () => {
  it('treats ₹50,000 and Rs 50k as the same budget', () => expect(valueOf('budget', '₹50,000')).toBe(valueOf('budget', 'Rs 50k')))
  it('reads lakhs', () => expect(valueOf('budget', '₹1.5 lakh')).toBe('amount:150000'))
  it('treats "15 January" and "January 15th" as the same date', () => expect(valueOf('deadline', '15 January')).toBe(valueOf('deadline', 'January 15th')))
  it('reads words as numbers for pages', () => expect(valueOf('pages', 'five pages')).toBe(valueOf('pages', '5 pages')))
  it('turns weeks into days', () => expect(valueOf('deadline', 'within 2 weeks')).toBe('span:14'))
  it('does not compare vague deadlines', () => expect(valueOf('deadline', 'ASAP')).toBeNull())
})

describe('conflict handling', () => {
  const t = THREAD_KEY.find(x => x.id === 't-budget-change')!
  const r = analyzeThread(t.text)
  const c = r.conflicts[0]
  it('shows both quotes with their messages', () => {
    expect(c.options.map(o => [o.n, o.quote])).toEqual([[1, '₹30,000'], [3, '₹45,000']])
    expect(conflictQuestion(c, r.messages)).toBe('You said “₹30,000” (Message 1, Priya, 12/01/26 10:15) and later “₹45,000” (Message 3, Priya, 14/01/26 18:02). Which budget stands?')
  })
  it('lets the latest statement win and keeps what it replaced', () => {
    expect(c.chosen).toEqual({ n: 3, label: 'confirmed', quote: '₹45,000' })
    expect(r.findings.find(f => f.key === 'budget')).toEqual({ key: 'budget', name: 'Budget', label: 'confirmed', quote: '₹45,000' })
    expect(c.options.filter(o => o !== c.chosen).map(o => o.quote)).toEqual(['₹30,000'])
    expect(openConflicts(r.conflicts)).toEqual([])
  })
  it('switches to the earlier statement when the user picks it', () => {
    const next = resolveConflict(r.findings, c, c.options[0]).find(f => f.key === 'budget')!
    expect(next).toEqual({ key: 'budget', name: 'Budget', label: 'confirmed', quote: '₹30,000' })
    expect(choose(r.conflicts, c, c.options[0])[0].chosen?.quote).toBe('₹30,000')
  })
  it('asks which one stands when the latest statement is only a maybe', () => {
    const h = analyzeThread(THREAD_KEY.find(x => x.id === 't-hedged-later')!.text)
    const open = openConflicts(h.conflicts)
    expect(open.map(x => x.key)).toEqual(['budget'])
    const q = rankQuestions(h.findings, 8, { budget: conflictQuestion(open[0], h.messages) }).find(x => x.key === 'budget')!
    expect(q.text).toContain('Which budget stands?')
  })
  it('counts everyone when no client is chosen, so a freelancer quote is flagged', () => {
    const f = THREAD_KEY.find(x => x.id === 't-freelancer-quote')!
    expect(analyzeThread(f.text).conflicts.map(x => x.key)).toEqual(['budget'])
  })
  it('never keeps an email address as an author', () => {
    const e = THREAD_KEY.find(x => x.id === 't-email-pages-change')!
    expect(splitThread(e.text).map(m => m.author)).toEqual(['Kavya Rao', 'Kavya Rao'])
  })
})
