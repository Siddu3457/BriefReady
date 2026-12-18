import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { applyReply } from './replyLoop'
import { isLocked, mergeChecklist } from './checklist'
import { SAMPLES } from '../data/decisionsAndRules'

describe('editable checklist', () => {
  const found = analyze(SAMPLES['Salon website'])
  it('starts with Confirmed items only, quoted', () => {
    const items = mergeChecklist([], found)
    expect(items.map(i => i.key)).toEqual(['deliverable', 'pages', 'features', 'budget', 'mobile'])
    expect(items.find(i => i.key === 'pages')!.text).toBe('Pages / scope: 4 page')
  })
  it('never adds an Unclear or Missing item', () => {
    expect(mergeChecklist([], analyze(SAMPLES['Vague request'])).map(i => i.key)).toEqual(['deliverable'])
  })
  it('keeps ticks on confirmed items and the user’s own items when merged again', () => {
    const first = mergeChecklist([], found).map(i => i.key === 'pages' ? { ...i, done: true } : i)
    const withOwn = [...first, { id: 'u0', text: 'Send invoice', done: false }]
    expect(mergeChecklist(withOwn, found)).toEqual(withOwn)
  })
  it('locks confirmed items: their text always follows the client’s words', () => {
    const tampered = mergeChecklist([], found).map(i => i.key === 'pages' ? { ...i, text: 'Forty pages' } : i)
    const again = mergeChecklist(tampered, found)
    expect(again.find(i => i.key === 'pages')!.text).toBe('Pages / scope: 4 page')
    expect(again.every(i => isLocked(i))).toBe(true)
    expect(isLocked({ id: 'u0', text: 'Send invoice', done: false })).toBe(false)
  })
  it('follows the brief field when the user refines it above', () => {
    const items = mergeChecklist(mergeChecklist([], found), found, { features: 'booking form, gallery, offers' })
    expect(items.find(i => i.key === 'features')!.text).toBe('Features: booking form, gallery, offers')
    const cleared = mergeChecklist(items, found, { features: '  ' })
    expect(cleared.find(i => i.key === 'features')!.text).toMatch(/^Features: .+/)
  })
  it('brings back a confirmed item that was dropped (for example from an older saved brief)', () => {
    const items = mergeChecklist(mergeChecklist([], found).filter(i => i.key !== 'pages'), found)
    expect(items.some(i => i.key === 'pages')).toBe(true)
  })
  it('drops a locked item once its detail is no longer confirmed', () => {
    const items = mergeChecklist(mergeChecklist([], found), found.map(f => f.key === 'pages' ? { ...f, label: 'unclear' as const } : f))
    expect(items.some(i => i.key === 'pages')).toBe(false)
  })
  it('adds items for details confirmed by a client reply', () => {
    const before = mergeChecklist([], analyze(SAMPLES['Vague request']))
    const { findings } = applyReply(analyze(SAMPLES['Vague request']), 'We need 5 pages: Home, About, Contact.')
    const after = mergeChecklist(before, findings)
    expect(after.map(i => i.key)).toContain('pages')
    expect(after.length).toBe(before.length + 1)
  })
})
