import { describe, expect, it } from 'vitest'
import { clientProblems, emptyClient, isMissingSchema, toInput, toRow } from './clients'

describe('client form checks', () => {
  it('needs a name, nothing else', () => {
    expect(clientProblems(emptyClient()).name).toBeTruthy()
    expect(clientProblems({ ...emptyClient(), name: 'Asha' })).toEqual({})
  })
  it('checks email only when one is given', () => {
    expect(clientProblems({ ...emptyClient(), name: 'Asha', email: 'not-an-email' }).email).toBeTruthy()
    expect(clientProblems({ ...emptyClient(), name: 'Asha', email: 'asha@studio.in' }).email).toBeUndefined()
  })
  it('limits note length', () => {
    expect(clientProblems({ ...emptyClient(), name: 'Asha', notes: 'x'.repeat(2001) }).notes).toBeTruthy()
  })
})

describe('client rows', () => {
  it('stores blank optional fields as null and trims', () => {
    expect(toRow({ name: '  Asha ', email: ' ', phone: '', company: 'Studio', notes: '' }))
      .toEqual({ name: 'Asha', email: null, phone: null, company: 'Studio', notes: null })
  })
  it('round-trips nulls back to empty strings for the form', () => {
    expect(toInput({ id: '1', name: 'Asha', email: null, phone: null, company: null, notes: null, created_at: '' }))
      .toEqual({ name: 'Asha', email: '', phone: '', company: '', notes: '' })
  })
})

describe('missing database update', () => {
  it('spots a missing table or column', () => {
    expect(isMissingSchema({ code: 'PGRST205', message: "Could not find the table 'public.clients' in the schema cache" })).toBe(true)
    expect(isMissingSchema({ code: '42703', message: 'column briefs.client_id does not exist' })).toBe(true)
    expect(isMissingSchema({ message: "Could not find the 'client_id' column of 'briefs' in the schema cache" })).toBe(true)
  })
  it('does not hide other errors', () => {
    expect(isMissingSchema({ code: '42501', message: 'new row violates row-level security policy' })).toBe(false)
    expect(isMissingSchema(new Error('Failed to fetch'))).toBe(false)
    expect(isMissingSchema(null)).toBe(false)
  })
})
