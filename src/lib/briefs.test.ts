import { describe, expect, it } from 'vitest'
import { checkTitle, TITLE_LIMIT, fitOriginal, ORIGINAL_LIMIT, summary } from './briefs'

const base = { id: '1', title: 'T', created_at: '2026-12-17', original_text: null }

describe('brief status', () => {
  it('is null when the database has no status column, so the buttons stay hidden', () => expect(summary(base).status).toBeNull())
  it('keeps a known status', () => expect(summary({ ...base, status: 'sent' }).status).toBe('sent'))
  it('treats an unknown or empty value as Draft', () => {
    expect(summary({ ...base, status: 'weird' }).status).toBe('draft')
    expect(summary({ ...base, status: null }).status).toBe('draft')
  })
})

describe('saving the original text', () => {
  it('keeps short text as it is', () => {
    expect(fitOriginal(null)).toEqual({ text: null, trimmed: false })
    expect(fitOriginal('I need a website')).toEqual({ text: 'I need a website', trimmed: false })
    expect(fitOriginal('x'.repeat(ORIGINAL_LIMIT)).trimmed).toBe(false)
  })
  it('cuts a long conversation to the database limit instead of failing the save', () => {
    const r = fitOriginal('a'.repeat(12000))
    expect(r.trimmed).toBe(true)
    expect(r.text).toHaveLength(ORIGINAL_LIMIT)
  })
  it('counts characters the way the database does, never splitting one', () => {
    const r = fitOriginal('नमस्ते 😀 '.repeat(800))
    expect(r.trimmed).toBe(true)
    expect(Array.from(r.text!)).toHaveLength(ORIGINAL_LIMIT)
    expect(r.text).not.toMatch(/[\ud800-\udbff]$/)
  })
})

describe('renaming a brief', () => {
  it('trims and collapses whitespace', () => expect(checkTitle('  Salon   site \n v2 ')).toEqual({ ok: true, title: 'Salon site v2' }))
  it('rejects an empty or blank name', () => {
    expect(checkTitle('').ok).toBe(false)
    expect(checkTitle('   \n ').ok).toBe(false)
  })
  it('rejects a name over the limit instead of cutting it', () => {
    expect(checkTitle('a'.repeat(TITLE_LIMIT)).ok).toBe(true)
    expect(checkTitle('a'.repeat(TITLE_LIMIT + 1)).ok).toBe(false)
  })
  it('counts Hindi and emoji by character', () => expect(checkTitle('😀'.repeat(TITLE_LIMIT)).ok).toBe(true))
})
