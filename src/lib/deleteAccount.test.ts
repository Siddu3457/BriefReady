import { beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmWordOk, deleteAccount, hasPasswordLogin, type User } from './auth'

// A fake database. Nothing here can reach a real account.
const rpc = vi.fn(async () => ({ error: null }))
const signOut = vi.fn(async () => ({ error: null }))
const signInWithPassword = vi.fn()
vi.mock('./supabase', () => ({
  authConfigured: true,
  returnUrl: () => 'http://localhost/',
  getSupabase: async () => ({ rpc, auth: { signOut, signInWithPassword } }),
}))

const pw: User = { id: 'u1', email: 'a@b.in', hasPassword: true }
const google: User = { id: 'u2', email: 'g@b.in', hasPassword: false }

beforeEach(() => { rpc.mockClear(); signOut.mockClear(); signInWithPassword.mockReset(); signInWithPassword.mockResolvedValue({ data: {}, error: null }) })

describe('deleteAccount: email accounts', () => {
  it('re-checks the current password with the account email, then deletes', async () => {
    await deleteAccount(pw, 'secret123')
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.in', password: 'secret123' })
    expect(rpc).toHaveBeenCalledWith('delete_my_account')
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
  })
  it('deletes nothing when the password is wrong', async () => {
    signInWithPassword.mockResolvedValue({ data: null, error: { message: 'Invalid login credentials' } })
    await expect(deleteAccount(pw, 'nope')).rejects.toMatchObject({ message: 'Invalid login credentials' })
    expect(rpc).not.toHaveBeenCalled()
  })
  it('deletes nothing when no password is given', async () => {
    await expect(deleteAccount(pw, '')).rejects.toThrow(/current password/)
    expect(signInWithPassword).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })
  it('does not sign out if the database refuses', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'boom' } } as never)
    await expect(deleteAccount(pw, 'secret123')).rejects.toMatchObject({ message: 'boom' })
    expect(signOut).not.toHaveBeenCalled()
  })
})

describe('deleteAccount: Google accounts', () => {
  it('needs the exact word DELETE', async () => {
    for (const bad of ['', 'delete', 'DELET', 'yes']) await expect(deleteAccount(google, bad)).rejects.toThrow(/Type DELETE/)
    expect(rpc).not.toHaveBeenCalled()
    expect(signInWithPassword).not.toHaveBeenCalled()
  })
  it('deletes after DELETE is typed', async () => {
    await deleteAccount(google, ' DELETE ')
    expect(rpc).toHaveBeenCalledWith('delete_my_account')
  })
})

describe('helpers', () => {
  it('confirmWordOk is case-sensitive', () => {
    expect(confirmWordOk('DELETE')).toBe(true)
    expect(confirmWordOk('delete')).toBe(false)
  })
  it('tells email accounts from Google-only ones', () => {
    expect(hasPasswordLogin({ id: '1', app_metadata: { provider: 'email', providers: ['email'] } })).toBe(true)
    expect(hasPasswordLogin({ id: '1', app_metadata: { provider: 'google', providers: ['google'] } })).toBe(false)
    expect(hasPasswordLogin({ id: '1', app_metadata: { providers: ['google', 'email'] } })).toBe(true)
    expect(hasPasswordLogin({ id: '1' })).toBe(true)
  })
})
