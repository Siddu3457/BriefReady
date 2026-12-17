import { describe, expect, it } from 'vitest'
import { summary } from './briefs'

const base = { id: '1', title: 'T', created_at: '2026-12-17', original_text: null }

describe('brief status', () => {
  it('is null when the database has no status column, so the buttons stay hidden', () => expect(summary(base).status).toBeNull())
  it('keeps a known status', () => expect(summary({ ...base, status: 'sent' }).status).toBe('sent'))
  it('treats an unknown or empty value as Draft', () => {
    expect(summary({ ...base, status: 'weird' }).status).toBe('draft')
    expect(summary({ ...base, status: null }).status).toBe('draft')
  })
})
