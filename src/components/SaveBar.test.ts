import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import SaveBar, { savedAgo } from './SaveBar'

const base = { configured: true, signedIn: true, state: 'idle' as const, savedAt: null, now: 1_000_000, onSave: () => {}, onSignIn: () => {} }
const html = (o: Partial<Parameters<typeof SaveBar>[0]>) => renderToStaticMarkup(createElement(SaveBar, { ...base, ...o }))

describe('savedAgo', () => {
  it('says just now under a minute', () => { expect(savedAgo(1000, 1000)).toBe('just now'); expect(savedAgo(0, 40_000)).toBe('just now') })
  it('counts minutes and hours', () => { expect(savedAgo(0, 5 * 60_000)).toBe('5 min ago'); expect(savedAgo(0, 2 * 3_600_000)).toBe('2 h ago') })
  it('never goes negative', () => expect(savedAgo(5000, 1000)).toBe('just now'))
})

describe('save bar', () => {
  it('shows nothing when accounts are not set up', () => expect(html({ configured: false })).toBe(''))
  it('signed in: a primary Save button', () => {
    const h = html({})
    expect(h).toContain('Save to my account'); expect(h).toContain('btn-primary'); expect(h).not.toContain('disabled')
  })
  it('signed in, saving: disabled and says Saving', () => {
    const h = html({ state: 'busy' }); expect(h).toContain('Saving…'); expect(h).toContain('disabled')
  })
  it('signed in, saved: shows Saved just now and a link to My briefs', () => {
    const h = html({ state: 'saved', savedAt: 1_000_000 }); expect(h).toContain('Saved just now'); expect(h).toContain('#/account')
  })
  it('hides itself while the save form is open', () => expect(html({ state: 'open' })).toBe(''))
  it('guest: a sign-in prompt that links to sign in', () => {
    const h = html({ signedIn: false }); expect(h).toContain('Sign in to save this brief'); expect(h).toContain('href="#/login"'); expect(h).not.toContain('Save to my account')
  })
})
