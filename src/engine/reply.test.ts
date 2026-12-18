import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { rankQuestions, replyLanguage, whatsappReply, whatsappLink, REPLY_MAX } from './questions'
import { SAMPLES } from '../data/decisionsAndRules'
import { HINDI_KEY } from '../data/hindiKey'
import { ANSWER_KEY } from '../data/answerKey'
import { MESSY_KEY } from '../data/messyKey'
import { HOLDOUT_KEY } from '../data/holdoutKey'

const qs = ['What is the delivery date?', 'How many pages?', 'What is the budget?']

describe('copy reply to client (WhatsApp)', () => {
  it('writes a friendly numbered English message', () => {
    const m = whatsappReply(qs)
    expect(m.startsWith('Hi! Thanks for the details')).toBe(true)
    expect(m).toContain('confirm 3 things?')
    expect(m).toContain('1. What is the delivery date?\n2. How many pages?\n3. What is the budget?')
    expect(m.trim().endsWith('Thanks!')).toBe(true)
  })
  it('greets a saved client by first name', () => expect(whatsappReply(qs, 'en', '  Priya   Sharma ')).toMatch(/^Hi Priya!/))
  it('uses Hinglish wording when asked', () => {
    const m = whatsappReply(qs, 'hinglish', 'Ravi')
    expect(m).toMatch(/^Namaste Ravi ji!/)
    expect(m).toContain('3 cheezein confirm karni hain')
    expect(m).toContain('1. What is the delivery date?')
  })
  it('handles one question in both languages', () => {
    expect(whatsappReply(['Budget?'])).toContain('confirm one thing?')
    expect(whatsappReply(['Budget?'], 'hinglish')).toContain('ek cheez confirm karni hai')
  })
  it(`keeps it short: at most ${REPLY_MAX} questions, the rest mentioned`, () => {
    const many = Array.from({ length: 8 }, (_, i) => `Question ${i + 1}?`)
    const m = whatsappReply(many)
    expect(m).toContain(`${REPLY_MAX}. Question ${REPLY_MAX}?`)
    expect(m).not.toContain(`${REPLY_MAX + 1}. Question`)
    expect(m).toContain('There are 3 smaller points we can sort out later.')
    expect(whatsappReply(many, 'hinglish')).toContain('Baaki 3 chhoti baatein')
  })
  it('returns nothing when there is nothing to ask (bad input)', () => {
    expect(whatsappReply([])).toBe('')
    expect(whatsappReply(['   ', ''])).toBe('')
  })
  it('flattens line breaks inside an edited question', () => expect(whatsappReply(['What\n\nbudget?'])).toContain('1. What budget?'))
  it('builds a WhatsApp link with the message encoded', () => {
    const l = whatsappLink('Hi! 1. A & B?')
    expect(l.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(l.split('text=')[1])).toBe('Hi! 1. A & B?')
  })
  it('works end to end on a vague request', () => {
    const m = whatsappReply(rankQuestions(analyze(SAMPLES['Vague request'])).map(q => q.text))
    expect(m).toContain('You said “quickly”')
  })
})

describe('reply language', () => {
  it('is English for an English request', () => {
    expect(replyLanguage(SAMPLES['Vague request'])).toBe('en')
    expect(replyLanguage(SAMPLES['Salon website'])).toBe('en')
  })
  it('is Hinglish for a Hinglish request', () => expect(replyLanguage('Mujhe ek website chahiye, jaldi ho jaye to accha hai')).toBe('hinglish'))
  it('reads the messy key\'s Hinglish gym message as Hinglish', () => { const k = MESSY_KEY.find(k => k.id === 'm-hinglish-gym')!; expect(replyLanguage(k.text)).toBe('hinglish') })
  it('is Hinglish for Devanagari text', () => expect(replyLanguage('मुझे वेबसाइट चाहिए')).toBe('hinglish'))
  it('counts a Hinglish rule match as one signal, not proof', () => {
    expect(replyLanguage('Website chahiye', [undefined, 'hinglish'])).toBe('hinglish')
    expect(replyLanguage('Budget is thirty thousand rupees', ['hinglish'])).toBe('en')
  })
  it('stays English for every English item in the labelled key', () => {
    // The messy key has one deliberately Hinglish message (m-hinglish-gym); that one should read as Hinglish.
    for (const k of [...ANSWER_KEY, ...MESSY_KEY, ...HOLDOUT_KEY].filter(k => !k.id.includes('hinglish'))) expect(replyLanguage(k.text, analyze(k.text).map(x => x.lang)), k.id).toBe('en')
  })
  it('is not fooled by one stray word', () => expect(replyLanguage('Bas a simple page please')).toBe('en'))
  it('picks Hinglish for every Hinglish item in the labelled key', () => {
    for (const k of HINDI_KEY.filter(k => !/[\u0900-\u097F]/.test(k.text))) {
      const f = analyze(k.text)
      expect(replyLanguage(k.text, f.map(x => x.lang)), k.id).toBe('hinglish')
    }
  })
})
