import { describe, expect, it } from 'vitest'
import { ANSWER_KEY } from '../data/answerKey'
import { analyze, findOne } from './ruleEngine'
import { applyReply } from './replyLoop'
import { evaluate } from './evaluate'
import { HOLDOUT_KEY } from '../data/holdoutKey'
import { RULES, SAMPLES, SAMPLE_REPLY } from '../data/decisionsAndRules'

const get = (text: string, key: string) => analyze(text).find(f => f.key === key)!

describe('answer key (improvement 1: verified-evidence engine)', () => {
  const rep = evaluate()
  it('has at least 20 hand-labelled requests', () => expect(ANSWER_KEY.length).toBeGreaterThanOrEqual(20))
  it('never cites a phrase that is not in the request', () => expect(rep.inventedQuotes).toBe(0))
  it('catches at least 80% of known gaps', () => expect(rep.gapsCaught / rep.gapsKnown).toBeGreaterThanOrEqual(0.8))
  it('never calls a gap Confirmed', () => expect(rep.wrongConfirmed).toBe(0))
  it('matches the exact label on at least 90% of checks', () => {
    if (rep.mismatches.length) console.log(rep.mismatches)
    expect(rep.labelsCorrect / rep.labelsChecked).toBeGreaterThanOrEqual(0.9)
  })
})

describe('held-out set (requests the rules were not tuned on)', () => {
  const rep = evaluate(HOLDOUT_KEY)
  it('never cites a phrase that is not in the request', () => expect(rep.inventedQuotes).toBe(0))
  it('catches at least 80% of known gaps', () => expect(rep.gapsCaught / rep.gapsKnown).toBeGreaterThanOrEqual(0.8))
  it('never calls a gap Confirmed', () => expect(rep.wrongConfirmed).toBe(0))
  it('matches the exact label on at least 90% of checks', () => expect(rep.labelsCorrect / rep.labelsChecked).toBeGreaterThanOrEqual(0.9))
})

describe('regressions found while testing', () => {
  it('does not read "Maybe 2" as a date', () => {
    const f = get(SAMPLES['Podcast logo'], 'deadline')
    expect(f.label).toBe('unclear')
    expect(f.quote).toBe('ASAP')
  })
  it('does not swallow a comma after an amount', () => expect(get('Budget is ₹30,000, ASAP.', 'budget').quote).toBe('₹30,000'))
  it('does not treat "complete" as a definition of done', () => expect(get('I need a complete website.', 'done').label).toBe('missing'))
  it('recognises "site" as a deliverable', () => expect(get('We want a modern site', 'deliverable').quote).toBe('site'))
  it('cites every vague style word', () => {
    const f = get('Make it simple and clean.', 'style')
    expect([f.quote, ...(f.also ?? [])]).toEqual(['simple', 'clean'])
  })
  it('does not confuse a mobile app with mobile-friendly', () => expect(get('Build a mobile app.', 'mobile').label).toBe('missing'))
  it('hedge words far from the phrase do not downgrade it', () => {
    expect(get('We are not sure about colours, but we need 4 pages.', 'pages').label).toBe('confirmed')
  })
  it('a hedge in an earlier clause does not hit a later clause', () => expect(get('Maybe a blog, I have my logo.', 'brand').label).toBe('confirmed'))
  it('hedge words next to the phrase do downgrade it', () => expect(get('Maybe 4 pages.', 'pages').label).toBe('unclear'))
})

describe('every finding passes the existence check', () => {
  it('quotes are substrings of every sample', () => {
    for (const t of Object.values(SAMPLES)) for (const f of analyze(t)) for (const q of [f.quote, ...(f.also ?? [])]) if (q) expect(t).toContain(q)
  })
  it('empty text finds nothing', () => expect(analyze('').every(f => f.label === 'missing')).toBe(true))
  it('no rule confirms an empty string', () => { for (const r of RULES) expect(findOne(r, '   ').label).toBe('missing') })
})

describe('client-reply loop (improvement 2)', () => {
  it('resolves open items with quotes from the reply', () => {
    const { findings, changes } = applyReply(analyze(SAMPLES['Vague request']), SAMPLE_REPLY)
    expect(changes.length).toBeGreaterThan(0)
    for (const c of changes) expect(SAMPLE_REPLY).toContain(c.quote)
    expect(findings.find(f => f.key === 'pages')!.label).toBe('confirmed')
  })
  it('never downgrades a Confirmed item', () => {
    const before = analyze(SAMPLES['Salon website'])
    const { findings } = applyReply(before, 'Actually maybe not sure about anything, soon.')
    for (const f of before.filter(x => x.label === 'confirmed')) expect(findings.find(x => x.key === f.key)!.label).toBe('confirmed')
  })
  it('keeps what each item was before, for the before/after view', () => {
    const { changes } = applyReply(analyze(SAMPLES['Vague request']), SAMPLE_REPLY)
    const deadline = changes.find(c => c.key === 'deadline')!
    expect(deadline).toMatchObject({ from: 'unclear', was: 'quickly', to: 'confirmed' })
    expect(changes.find(c => c.key === 'pages')!.was).toBe('')
  })
  it('reports no changes when the reply answers nothing', () => expect(applyReply(analyze(SAMPLES['Vague request']), 'Thanks, talk soon!').changes).toHaveLength(0))
})
