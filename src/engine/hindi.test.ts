import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { applyReply } from './replyLoop'
import { evaluate } from './evaluate'
import { HINDI_HOLDOUT_KEY, HINDI_KEY } from '../data/hindiKey'
import { SAMPLES } from '../data/decisionsAndRules'

const get = (text: string, key: string) => analyze(text).find(f => f.key === key)!

describe('Hindi and Hinglish answer key (used to write the rules)', () => {
  const rep = evaluate(HINDI_KEY)
  it('has at least 20 hand-labelled messages', () => expect(HINDI_KEY.length).toBeGreaterThanOrEqual(20))
  it('never cites a phrase that is not in the message', () => expect(rep.inventedQuotes).toBe(0))
  it('catches at least 80% of known gaps', () => expect(rep.gapsCaught / rep.gapsKnown).toBeGreaterThanOrEqual(0.8))
  it('never calls a gap Confirmed', () => expect(rep.wrongConfirmed).toBe(0))
  it('matches the exact label on at least 90% of checks', () => expect(rep.labelsCorrect / rep.labelsChecked).toBeGreaterThanOrEqual(0.9))
})

describe('Hindi and Hinglish held-out set (written after the rules were frozen)', () => {
  const rep = evaluate(HINDI_HOLDOUT_KEY)
  it('never cites a phrase that is not in the message', () => expect(rep.inventedQuotes).toBe(0))
  it('catches at least 80% of known gaps', () => expect(rep.gapsCaught / rep.gapsKnown).toBeGreaterThanOrEqual(0.8))
  it('matches the exact label on at least 90% of checks', () => expect(rep.labelsCorrect / rep.labelsChecked).toBeGreaterThanOrEqual(0.9))
})

describe('Hindi and Hinglish rules', () => {
  it('labels a Devanagari match as Hindi and quotes it exactly', () => {
    const f = get('हमें पांच पेज की वेबसाइट चाहिए।', 'pages')
    expect(f).toMatchObject({ label: 'confirmed', quote: 'पांच पेज', lang: 'hindi' })
  })
  it('labels a Latin-letter Hindi match as Hinglish', () => expect(get('Website 2 hafte mein chahiye.', 'deadline')).toMatchObject({ label: 'confirmed', quote: '2 hafte mein', lang: 'hinglish' }))
  it('leaves English findings unlabelled', () => {
    for (const t of Object.values(SAMPLES)) for (const f of analyze(t)) expect(f.lang).toBeUndefined()
  })
  it('keeps the English finding when English already confirms', () => {
    const f = get('Budget is ₹30,000 hai.', 'budget')
    expect(f.quote).toBe('₹30,000')
    expect(f.lang).toBeUndefined()
  })
  it('accepts both spellings of the nasal mark (पांच / पाँच)', () => expect(get('पाँच पेज चाहिए', 'pages').quote).toBe('पाँच पेज'))
  it('accepts nukta letters typed either way, or without the dot', () => {
    for (const w of ['हफ़्ते', 'ह\u095E्ते', 'हफ्ते']) expect(get(`2 ${w} में चाहिए`, 'deadline').label).toBe('confirmed')
  })
  it('does not match a Devanagari word inside a longer word', () => expect(get('यह पेजर है', 'pages').label).toBe('missing'))
  it('reads Hindi doubt words after the phrase as a hedge', () => {
    expect(get('Website chahiye, shayad 6 page', 'pages').label).toBe('unclear')
    expect(get('ब्लॉग नहीं चाहिए', 'features').label).toBe('unclear')
  })
  it('reads a flexible amount as unclear, even past a comma', () => expect(get('Budget 2000 tak hai, shayad thoda upar ja sakte hain.', 'budget').label).toBe('unclear'))
  it('a plain doubt word after a comma does not hit an earlier decision', () => expect(get('Website chahiye, shayad 6 page', 'deliverable').label).toBe('confirmed'))
  it('reads maintenance with the time after it', () => expect(get('Maintenance har mahine chahiye.', 'maintenance')).toMatchObject({ label: 'confirmed', lang: 'hinglish' }))
  it('cites a lakh budget whole', () => expect(get('budget 1.5 lakh rupaye', 'budget').quote).toBe('budget 1.5 lakh'))
  it('resolves open items from a Hinglish reply, quoting the reply', () => {
    const reply = 'Paanch page chahiye, 10 din mein. Photos hum denge.'
    const { findings, changes } = applyReply(analyze(SAMPLES['Vague request']), reply)
    for (const c of changes) expect(reply).toContain(c.quote)
    expect(findings.find(f => f.key === 'pages')).toMatchObject({ label: 'confirmed', lang: 'hinglish' })
    expect(findings.find(f => f.key === 'content')!.label).toBe('confirmed')
  })
})
