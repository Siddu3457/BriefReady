import { describe, expect, it } from 'vitest'
import { authMessage, emailProblem, passwordProblem } from './validate'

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
