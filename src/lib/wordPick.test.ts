import { describe, expect, it } from 'vitest'
import { pickedText, splitWords, tapWord } from './wordPick'

const text = 'Need a salon website with a booking system, by March.'
const w = splitWords(text)
const idx = (s: string) => w.findIndex(x => text.slice(x.start, x.end) === s)

describe('tap a word', () => {
  it('one tap picks the whole word', () => {
    expect(pickedText(text, w, tapWord(null, idx('salon')))).toBe('salon')
  })
  it('more taps grow a phrase, punctuation inside stays, trailing punctuation does not', () => {
    let p = tapWord(null, idx('booking'))
    p = tapWord(p, idx('system'))
    expect(pickedText(text, w, p)).toBe('booking system')
    p = tapWord(p, idx('March'))
    expect(pickedText(text, w, p)).toBe('booking system, by March')
  })
  it('tapping an end trims it, tapping the only word clears it', () => {
    let p = tapWord(tapWord(null, idx('salon')), idx('website'))
    p = tapWord(p, idx('salon'))
    expect(pickedText(text, w, p)).toBe('website')
    expect(tapWord(p, idx('website'))).toBeNull()
  })
  it('handles Hindi and apostrophes', () => {
    const h = 'मुझे वेबसाइट चाहिए, don’t delay'
    const ws = splitWords(h)
    expect(ws.map(x => h.slice(x.start, x.end))).toEqual(['मुझे', 'वेबसाइट', 'चाहिए', 'don’t', 'delay'])
  })
})
