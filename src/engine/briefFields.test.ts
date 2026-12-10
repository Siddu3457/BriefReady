import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { applyReply } from './replyLoop'
import { fieldSource } from './briefFields'
import { toMarkdown } from './exportMarkdown'
import { SAMPLES } from '../data/decisionsAndRules'

const salon = analyze(SAMPLES['Salon website'])
const get = (key: string, list = salon) => list.find(f => f.key === key)!

describe('where a brief field comes from', () => {
  it('a Confirmed field left alone is the client’s words', () => expect(fieldSource(get('budget'), undefined)).toEqual({ value: '₹30,000', source: 'client' }))
  it('an open field left alone is To be confirmed', () => expect(fieldSource(get('deadline'), undefined)).toEqual({ value: 'To be confirmed', source: 'open' }))
  it('typing in an open field makes it yours, not the client’s', () => expect(fieldSource(get('deadline'), '15 March')).toEqual({ value: '15 March', source: 'you' }))
  it('rewording a Confirmed field makes it yours', () => expect(fieldSource(get('pages'), 'Five pages').source).toBe('you'))
  it('retyping exactly the client’s words keeps it the client’s', () => expect(fieldSource(get('budget'), ' ₹30,000 ').source).toBe('client'))
  it('clearing a field makes it To be confirmed again, never an empty fact', () => expect(fieldSource(get('budget'), '   ')).toEqual({ value: 'To be confirmed', source: 'open' }))
  it('after a client reply, your earlier text still counts as yours', () => {
    const { findings } = applyReply(analyze(SAMPLES['Vague request']), 'Budget is ₹25,000.')
    expect(fieldSource(get('budget', findings), '₹20,000').source).toBe('you')
  })
})

describe('exports never pass your text off as the client’s', () => {
  const md = toMarkdown({
    original: 'x', checklist: [], questions: [],
    fields: [{ name: 'Budget', value: '₹20,000', source: 'you' }, { name: 'Pages', value: '4 page', source: 'client' }, { name: 'Deadline', value: 'To be confirmed', source: 'open' }],
  })
  it('labels your text', () => expect(md).toContain('- **Budget:** ₹20,000 _(added by you, not stated by the client)_'))
  it('leaves the client’s words unlabelled', () => expect(md).toContain('- **Pages:** 4 page\n'))
  it('keeps To be confirmed', () => expect(md).toContain('- **Deadline:** To be confirmed\n'))
})
