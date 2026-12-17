import { afterEach, describe, expect, it, vi } from 'vitest'

// supabase.ts reads its settings when it loads, so each case loads a fresh copy.
async function load(env: Record<string, string>, reply?: unknown, ok = true) {
  vi.resetModules()
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v)
  const fetchMock = vi.fn().mockResolvedValue({ ok, json: async () => reply })
  vi.stubGlobal('fetch', fetchMock)
  return { mod: await import('./supabase'), fetchMock }
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('Continue with Google shows only when Google is on', () => {
  const env = { VITE_SUPABASE_URL: 'https://demo.supabase.co/', VITE_SUPABASE_ANON_KEY: 'anon' }
  it('is hidden when accounts are not set up, without calling anything', async () => {
    const { mod, fetchMock } = await load({ VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' })
    expect(await mod.googleEnabled()).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('asks Supabase public settings once and shows it when Google is enabled', async () => {
    const { mod, fetchMock } = await load(env, { external: { google: true } })
    expect(await mod.googleEnabled()).toBe(true)
    expect(await mod.googleEnabled()).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://demo.supabase.co/auth/v1/settings')
  })
  it('stays hidden when Google is off or the settings cannot be read', async () => {
    expect(await (await load(env, { external: { google: false } })).mod.googleEnabled()).toBe(false)
    expect(await (await load(env, null, false)).mod.googleEnabled()).toBe(false)
  })
})
