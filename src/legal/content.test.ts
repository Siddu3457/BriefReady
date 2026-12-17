import { describe, expect, it } from 'vitest'
import { PRIVACY, TERMS, legalHtml, parseInline } from './content'

describe('legal pages', () => {
  it('splits [text](url) links', () => {
    expect(parseInline('See [Supabase](https://supabase.com) now')).toEqual([{ text: 'See ' }, { text: 'Supabase', href: 'https://supabase.com' }, { text: ' now' }])
  })
  it('writes script-free HTML with working links between the two pages', () => {
    const html = legalHtml(TERMS)
    expect(html).not.toMatch(/<script/i)
    expect(html).toContain('href="/privacy"')
    expect(html).toContain('href="/#/privacy"') // in-text link from Terms to the in-app policy
  })
  it('names what is stored and what goes to AI', () => {
    const text = JSON.stringify(PRIVACY)
    for (const w of ['email address', 'original client message', 'Clients page', 'Google', 'Gemini', 'does not store or log', 'Delete my account']) expect(text).toContain(w)
  })
})
