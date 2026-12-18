import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { rankQuestions, formatMessage, mailtoLink, questionText } from './questions'
import { toMarkdown } from './exportMarkdown'
import { SAMPLES } from '../data/decisionsAndRules'

const rank = (t: string, max?: number) => rankQuestions(analyze(t), max)

describe('ranked questions (improvement 3)', () => {
  const q = rank(SAMPLES['Vague request'])
  it('asks about pages, features and the delivery date first', () => {
    expect(q.slice(0, 3).map(x => x.key).sort()).toEqual(['deadline', 'features', 'pages'])
  })
  it('is sorted from highest to lowest score', () => {
    for (let i = 1; i < q.length; i++) expect(q[i - 1].score).toBeGreaterThanOrEqual(q[i].score)
  })
  it('asks 5 to 8 questions for a sparse request', () => {
    expect(q.length).toBeGreaterThanOrEqual(5)
    expect(q.length).toBeLessThanOrEqual(8)
  })
  it('quotes the client when the wording was vague', () => {
    expect(q.find(x => x.key === 'deadline')!.text).toBe('You said “quickly”. What is the delivery date, and is it fixed?')
    expect(q.find(x => x.key === 'style')!.text).toContain('“modern”')
  })
  it('does not ask about confirmed items', () => {
    const s = rank(SAMPLES['Salon website']).map(x => x.key)
    for (const k of ['pages', 'budget', 'mobile', 'features']) expect(s).not.toContain(k)
  })
  it('ranks an Unclear item above the same item when Missing', () => {
    const unclear = rank('Need a site soon.').find(x => x.key === 'deadline')!
    const missing = rank('Need a site.').find(x => x.key === 'deadline')!
    expect(unclear.score).toBeGreaterThan(missing.score)
  })
  it('does not ask about style when the client gave none', () => expect(rank('Need a site.').some(x => x.key === 'style')).toBe(false))
  it('respects the maximum', () => expect(rank('Need a site.', 5)).toHaveLength(5))
  it('gives every question a priority and an effect', () => {
    for (const x of q) { expect(['High', 'Medium', 'Low']).toContain(x.priority); expect(x.impact.length).toBeGreaterThan(0) }
  })
  it('is stable: same input, same order', () => expect(rank(SAMPLES['Vague request']).map(x => x.key)).toEqual(q.map(x => x.key)))
  it('joins several vague words', () => expect(questionText('What?', ['simple', 'clean'])).toBe('You said “simple” and “clean”. What?'))
})

describe('channel formats', () => {
  it('email has a subject and greeting', () => expect(formatMessage(['A?'], 'email')).toMatch(/^Subject: .*\n\nHello,[\s\S]*1\. A\?[\s\S]*Thank you\.$/))
  it('chat is short and numbered', () => {
    const m = formatMessage(['A?', 'B?'], 'chat')
    expect(m).toContain('1. A?\n2. B?')
    expect(m).not.toContain('Subject')
  })
  it('greets a saved client by name', () => {
    expect(formatMessage(['A?'], 'email', '  Priya  Sharma ')).toContain('\n\nHello Priya Sharma,\n\n')
    expect(formatMessage(['A?'], 'chat', 'Priya')).toMatch(/^Hi Priya! /)
    expect(formatMessage(['A?'], 'email', '')).toContain('\n\nHello,\n\n')
  })
  it('builds a mailto link with subject and body, without the Subject line in the body', () => {
    const link = mailtoLink('priya@studio.in', formatMessage(['Which pages & when?'], 'email', 'Priya'))
    expect(link.startsWith('mailto:priya%40studio.in?subject=A%20few%20details%20before%20I%20start&body=')).toBe(true)
    const body = decodeURIComponent(link.split('&body=')[1])
    expect(body).toMatch(/^Hello Priya,/)
    expect(body).toContain('1. Which pages & when?')
    expect(body).not.toContain('Subject:')
  })
})

describe('markdown export', () => {
  const md = toMarkdown({
    original: 'Build a modern website quickly.\nThanks',
    fields: [{ name: 'Deadline', value: 'To be confirmed' }],
    checklist: [{ text: 'Deliverable: website', done: true }, { text: 'Pages', done: false }],
    questions: [{ text: 'Which pages?', priority: 'High' }],
  })
  it('quotes the original request line by line', () => expect(md).toContain('> Build a modern website quickly.\n> Thanks'))
  it('keeps To be confirmed fields', () => expect(md).toContain('- **Deadline:** To be confirmed'))
  it('writes checklist ticks', () => expect(md).toContain('- [x] Deliverable: website\n- [ ] Pages'))
  it('shows how many are done in the checklist heading', () => expect(md).toContain('## Deliverables checklist (1 of 2 done)'))
  it('numbers questions with priority', () => expect(md).toContain('1. (High) Which pages?'))
  it('ends with the not-a-contract notice', () => expect(md).toContain('Draft for your review, not a contract.'))
})

describe('questions cut by the cap', () => {
  it('rankQuestions with a higher cap returns every open question', () => {
    const all = rank(SAMPLES['Vague request'], 99)
    expect(all.length).toBeGreaterThan(rank(SAMPLES['Vague request'], 3).length)
  })
})
