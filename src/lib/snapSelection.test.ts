import { describe, expect, it } from 'vitest'
import { snapOffsets } from './snapSelection'

const t = 'Need a salon with a booking system, by March.'
describe('snapOffsets', () => {
  it('grows a mid-word selection to whole words', () => {
    const s = t.indexOf('with a book'), e = s + 'with a book'.length
    const [a, b] = snapOffsets(t, s, e)
    expect(t.slice(a, b)).toBe('with a booking')
    const [c, d] = snapOffsets(t, t.indexOf('alon'), t.indexOf('alon') + 3)
    expect(t.slice(c, d)).toBe('salon')
  })
  it('leaves already-clean selections alone', () => {
    const s = t.indexOf('by March'), e = s + 8
    expect(snapOffsets(t, s, e)).toEqual([s, e])
  })
  it('handles Hindi words and apostrophes', () => {
    const h = 'मुझे वेबसाइट चाहिए, don’t delay'
    const s = h.indexOf('बसाइट'), [a, b] = snapOffsets(h, s, s + 3)
    expect(h.slice(a, b)).toBe('वेबसाइट')
    const [c, d] = snapOffsets(h, h.indexOf('on’'), h.indexOf('on’') + 3)
    expect(h.slice(c, d)).toBe('don’t')
  })
})
