import { describe, expect, it } from 'vitest'
import { FIELD_OPTIONS, isPicked, pickOption } from './fieldOptions'
import { RULES } from '../data/decisionsAndRules'

describe('brief field options', () => {
  it('has options for every field in the brief', () => {
    for (const r of RULES) expect(FIELD_OPTIONS[r.key]?.options.length, r.key).toBeGreaterThan(1)
  })
  it('single fields take one option and clear on a second click', () => {
    expect(pickOption('', 'Minimal')).toBe('Minimal')
    expect(pickOption('Minimal', 'Modern')).toBe('Modern')
    expect(pickOption('Minimal', 'Minimal')).toBe('')
  })
  it('multi fields add and remove options in a list', () => {
    const a = pickOption('', 'Gallery', true)
    const b = pickOption(a, 'Booking', true)
    expect(b).toBe('Gallery, Booking')
    expect(isPicked(b, 'Booking', true)).toBe(true)
    expect(pickOption(b, 'Gallery', true)).toBe('Booking')
  })
})
