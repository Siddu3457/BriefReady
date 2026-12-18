import { describe, expect, it, vi } from 'vitest'
import { checkTitle, copyTitle, duplicateBrief, TITLE_LIMIT, fitOriginal, ORIGINAL_LIMIT, summary } from './briefs'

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

describe('copyTitle', () => {
  it('adds (copy) to the name', () => expect(copyTitle('Salon website')).toBe('Salon website (copy)'))
  it('collapses spaces and handles an empty name', () => {
    expect(copyTitle('  A   B ')).toBe('A B (copy)')
    expect(copyTitle('   ')).toBe('Untitled brief (copy)')
  })
  it('copying a copy stacks the suffix, and a long name is cut inside the name so it still fits', () => {
    expect(copyTitle('X (copy)')).toBe('X (copy) (copy)')
    const t = copyTitle('n'.repeat(TITLE_LIMIT))
    expect(Array.from(t)).toHaveLength(TITLE_LIMIT)
    expect(t.endsWith(' (copy)')).toBe(true)
  })
})

const src = { id: 'b1', title: 'Salon', brief: { a: 1 }, original_text: 'hi', created_at: '2026-12-01', client_id: 'c1' }
function fakeDb(insertResult: { data: unknown; error: unknown }) {
  const insert = vi.fn(() => ({ select: () => ({ single: async () => insertResult }) }))
  const from = vi.fn((_t: string) => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: src, error: null }) }) }),
    insert,
  }))
  return { from, insert }
}
vi.mock('./supabase', () => ({ getSupabase: vi.fn() }))

describe('duplicateBrief', () => {
  it('inserts a copy with the same content and client, named (copy), and returns it as a Draft', async () => {
    const db = fakeDb({ data: { id: 'b2', title: 'Salon (copy)', created_at: '2026-12-02', original_text: 'hi', client_id: 'c1', status: 'draft' }, error: null })
    const { getSupabase } = await import('./supabase')
    vi.mocked(getSupabase).mockResolvedValue(db as never)
    const out = await duplicateBrief('b1')
    expect(db.insert).toHaveBeenCalledWith({ title: 'Salon (copy)', brief: { a: 1 }, original_text: 'hi', client_id: 'c1' })
    expect(out).toMatchObject({ id: 'b2', title: 'Salon (copy)', client_id: 'c1', status: 'draft' })
  })
  it('surfaces a database error so the page can show it', async () => {
    const db = fakeDb({ data: null, error: new Error('boom') })
    const { getSupabase } = await import('./supabase')
    vi.mocked(getSupabase).mockResolvedValue(db as never)
    await expect(duplicateBrief('b1')).rejects.toThrow('boom')
  })
})
