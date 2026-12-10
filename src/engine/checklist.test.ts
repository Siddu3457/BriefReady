import { describe, expect, it } from 'vitest'
import { analyze } from './ruleEngine'
import { applyReply } from './replyLoop'
import { mergeChecklist } from './checklist'
import { SAMPLES } from '../data/decisionsAndRules'

describe('editable checklist', () => {
  const found = analyze(SAMPLES['Salon website'])
  it('starts with Confirmed items only, quoted', () => {
    const items = mergeChecklist([], found, [])
    expect(items.map(i => i.key)).toEqual(['deliverable', 'pages', 'features', 'mobile'])
    expect(items.find(i => i.key === 'pages')!.text).toBe('Pages / scope: 4 page')
  })
  it('never adds an Unclear or Missing item', () => {
    expect(mergeChecklist([], analyze(SAMPLES['Vague request']), []).map(i => i.key)).toEqual(['deliverable'])
  })
  it('keeps the user’s edits, ticks and own items when merged again', () => {
    const first = mergeChecklist([], found, []).map(i => i.key === 'pages' ? { ...i, text: 'Four pages', done: true } : i)
    const withOwn = [...first, { id: 'u0', text: 'Send invoice', done: false }]
    const again = mergeChecklist(withOwn, found, [])
    expect(again).toEqual(withOwn)
  })
  it('does not bring back an item the user removed', () => {
    const items = mergeChecklist([], found, ['gallery', 'pages'])
    expect(items.some(i => i.key === 'pages')).toBe(false)
  })
  it('adds items for details confirmed by a client reply', () => {
    const before = mergeChecklist([], analyze(SAMPLES['Vague request']), [])
    const { findings } = applyReply(analyze(SAMPLES['Vague request']), 'We need 5 pages: Home, About, Contact.')
    const after = mergeChecklist(before, findings, [])
    expect(after.map(i => i.key)).toContain('pages')
    expect(after.length).toBe(before.length + 1)
  })
})
