import type { SupabaseClient } from '@supabase/supabase-js'

// Accounts are optional. Without these two variables the app runs fully in guest mode,
// loads no Supabase code and talks to no server.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const authConfigured = !!(url && anonKey)

let client: Promise<SupabaseClient> | null = null

// The client is loaded on demand, in its own small file, so guests never download it.
export function getSupabase(): Promise<SupabaseClient> {
  if (!authConfigured) return Promise.reject(new Error('Accounts are not set up yet.'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(url!, anonKey!, {
    // PKCE: the sign-in link carries a one-time code, not a token. Supabase keeps the session in its own storage.
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  }))
  return client
}

// Where sign-in links and Google send the user back: this page, without any hash route.
export const returnUrl = () => window.location.origin + window.location.pathname
