import type { SupabaseClient } from '@supabase/supabase-js'

// Accounts are optional. Without these two variables the app runs fully in guest mode,
// loads no Supabase code and talks to no server.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const authConfigured = !!(url && anonKey)

let client: Promise<SupabaseClient> | null = null

// A request that never answers must not leave a spinner or "Saving…" on screen for ever.
export const DB_TIMEOUT_MS = 20_000
// Named AbortError so Supabase does not retry it three more times (which would make the wait four times longer).
function timedOut() {
  const e = new Error('The server took too long to answer. Check your connection and try again.')
  e.name = 'AbortError'
  return e
}
export function fetchWithTimeout(ms = DB_TIMEOUT_MS, base: typeof fetch = (...a) => fetch(...a)): typeof fetch {
  return (input, init = {}) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), ms)
    init.signal?.addEventListener('abort', () => ctrl.abort())
    return base(input, { ...init, signal: ctrl.signal })
      .catch(e => { throw ctrl.signal.aborted && !init.signal?.aborted ? timedOut() : e })
      .finally(() => clearTimeout(timer))
  }
}

// The client is loaded on demand, in its own small file, so guests never download it.
export function getSupabase(): Promise<SupabaseClient> {
  if (!authConfigured) return Promise.reject(new Error('Accounts are not set up yet.'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url!, anonKey!, {
    // PKCE: the sign-in link carries a one-time code, not a token. Supabase keeps the session in its own storage.
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: fetchWithTimeout() },
  }))
  return client
}

// Where sign-in links and Google send the user back: this page, without any hash route.
export const returnUrl = () => window.location.origin + window.location.pathname

// Is "Continue with Google" switched on in Supabase (Authentication > Providers > Google)? Supabase's public
// settings endpoint says so. Asked once per page load. If it is off or cannot be reached, the button stays hidden,
// so nobody is sent to a Supabase error page.
let google: Promise<boolean> | null = null
export function googleEnabled(): Promise<boolean> {
  if (!authConfigured) return Promise.resolve(false)
  google ??= fetch(`${url!.replace(/\/$/, '')}/auth/v1/settings`, { headers: { apikey: anonKey! } })
    .then(r => (r.ok ? r.json() : null))
    .then(s => !!s?.external?.google)
    .catch(() => false)
  return google
}
