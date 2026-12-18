import { describe, expect, it } from 'vitest'
import { authMessage, emailProblem, itemProblem, passwordProblem } from './validate'

describe('sign-in form checks', () => {
  it('asks for an email, then a valid one', () => {
    expect(emailProblem('')).toMatch(/Enter your email/)
    expect(emailProblem('sam@')).toMatch(/like name@example.com/)
    expect(emailProblem(' sam@studio.in ')).toBeNull()
  })
  it('needs at least 8 characters and says how many so far', () => {
    expect(passwordProblem('')).toMatch(/Enter a password/)
    expect(passwordProblem('abc')).toMatch(/3 so far/)
    expect(passwordProblem('abcdefgh')).toBeNull()
  })
  it('rewrites server errors into a fix', () => {
    expect(authMessage({ message: 'Invalid login credentials' })).toMatch(/do not match/)
    expect(authMessage({ message: 'User already registered' })).toMatch(/Sign in instead/)
    expect(authMessage(null)).toMatch(/try again/)
  })
})

describe('checklist item checks', () => {
  it('accepts plain items, including capitals and other scripts', () => {
    for (const t of ['Send invoice', ' Share PDF mockups by 5 pm ', 'Logo: 3 options', 'Logo source files', 'PDF', 'Hindi translation', 'Final invoice sent', 'बुकिंग फॉर्म जोड़ें']) expect(itemProblem(t)).toBeNull()
  })
  it('asks for text, and rejects junk', () => {
    expect(itemProblem('   ')).toMatch(/Type an item/)
    expect(itemProblem('ab')).toMatch(/real word/)
    expect(itemProblem('ll y;ykj')).toMatch(/stray symbols/)
    expect(itemProblem('123 456')).toMatch(/real word/)
    expect(itemProblem(';utx')).toMatch(/stray symbols/)
    expect(itemProblem('ll y;ykj')).toMatch(/stray symbols/)
    for (const junk of ['jpin', 'sghr', 'srh je', 'zxcvb asdfg', 'qwerty']) expect(itemProblem(junk)).toMatch(/not look like a real item/)
  })
  it('rejects duplicates (ignoring case and spacing) and very long text', () => {
    expect(itemProblem('send  INVOICE', ['Send invoice'])).toMatch(/already on the list/)
    expect(itemProblem('Pages / scope: 4 page', ['Pages / scope: 4 page'])).toMatch(/already/)
    expect(itemProblem('a word '.repeat(40))).toMatch(/under 200/)
  })
})
