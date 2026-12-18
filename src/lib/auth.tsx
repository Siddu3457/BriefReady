import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { authConfigured, getSupabase, returnUrl } from './supabase'
import { clearDraft } from './draft'
import { navigate, rememberReturn, setAuthNotice, takeReturn } from './router'

// hasPassword: the account has an email sign-in (so deleting it can ask for the password). Google-only accounts do not.
export type User = { id: string; email: string; hasPassword: boolean }
type AuthState = { configured: boolean; ready: boolean; user: User | null }

const Ctx = createContext<AuthState>({ configured: false, ready: true, user: null })
export const useAuth = () => useContext(Ctx)

export const AUTH_WAIT_MS = 10_000
type RawUser = { id: string; email?: string; app_metadata?: { provider?: string; providers?: string[] } }
export const hasPasswordLogin = (u: RawUser) => {
  const list = u.app_metadata?.providers ?? (u.app_metadata?.provider ? [u.app_metadata.provider] : [])
  return list.length === 0 || list.includes('email')
}
const toUser = (u?: RawUser | null): User | null => (u ? { id: u.id, email: u.email ?? '', hasPassword: hasPasswordLogin(u) } : null)

// Guest first: with no Supabase settings this provider does nothing and every screen works.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ configured: authConfigured, ready: !authConfigured, user: null })
  useEffect(() => {
    if (!authConfigured) return
    let stop = () => {}
    let alive = true
    // If the auth service never answers (offline, blocked), stop the loading screen and carry on as signed out.
    const giveUp = setTimeout(() => alive && setState(s => (s.ready ? s : { ...s, ready: true })), AUTH_WAIT_MS)
    getSupabase().then(sb => {
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        if (!alive) return
        setState(s => ({ ...s, ready: true, user: toUser(session?.user) }))
        const hasCode = new URLSearchParams(window.location.search).has('code')
        // PKCE: the link's code only works in the browser that asked for it. If it could not be exchanged, say so.
        if (event === 'INITIAL_SESSION' && !session && hasCode) {
          history.replaceState(null, '', returnUrl())
          setAuthNotice('That link could not sign you in here. Open it in the same browser you used to request it, or sign in with your password.')
          navigate('/login')
        }
        if (event === 'PASSWORD_RECOVERY') navigate('/reset-password')
        else if (event === 'SIGNED_IN' && hasReturn()) navigate(takeReturn())
        // A sign-in link or Google brings the user back with "?code=": tidy it out of the address bar once used.
        if (session && hasCode) history.replaceState(null, '', returnUrl() + window.location.hash)
      })
      stop = () => data.subscription.unsubscribe()
    }).catch(() => alive && setState(s => ({ ...s, ready: true })))
    return () => { alive = false; clearTimeout(giveUp); stop() }
  }, [])
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

function hasReturn() { try { return !!sessionStorage.getItem('briefready-after-auth') } catch { return false } }

// ---------- Actions. Supabase stores the session; this app never stores passwords or tokens itself. ----------
async function sb() { return getSupabase() }
function ok<R extends { error: unknown; data: unknown }>(r: R): R['data'] { if (r.error) throw r.error; return r.data }

export async function signInWithPassword(email: string, password: string) {
  return ok(await (await sb()).auth.signInWithPassword({ email: email.trim(), password }))
}
// Only the email and password go to the auth service. Nothing from a pasted client message is ever sent here.
export async function signUp(email: string, password: string) {
  const data = ok(await (await sb()).auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: returnUrl() } }))
  // With email confirmation on, Supabase hides whether an email is taken: it returns a user with no identities.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new Error('User already registered')
  return data
}
// Google sends the user back to this page with "?code=" (PKCE). The hash route is not kept in the redirect, so
// where to go afterwards is remembered for this tab and picked up on SIGNED_IN above.
export async function signInWithGoogle(back = '/') {
  rememberReturn(back)
  return ok(await (await sb()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: returnUrl() } }))
}
export async function sendMagicLink(email: string) {
  return ok(await (await sb()).auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: returnUrl() } }))
}
export async function sendPasswordReset(email: string) {
  return ok(await (await sb()).auth.resetPasswordForEmail(email.trim(), { redirectTo: returnUrl() }))
}
export async function updatePassword(password: string) {
  return ok(await (await sb()).auth.updateUser({ password }))
}
export async function signOut() {
  const { error } = await (await sb()).auth.signOut()
  if (error) throw error
  // Work in progress is kept per tab; a shared computer should not show it to the next person.
  clearDraft()
}
// Runs the delete_my_account() database function (docs/supabase.sql): removes the user and, by cascade, every saved brief.
// Nothing is deleted until the caller has proved it is really them: the current password (email accounts),
// or the typed word DELETE (Google accounts, which have no password). Checked here too, not only in the screen.
export const DELETE_WORD = 'DELETE'
export const confirmWordOk = (typed: string) => typed.trim() === DELETE_WORD
export async function deleteAccount(user: User, proof: string) {
  if (user.hasPassword) {
    if (!proof) throw new Error('Enter your current password to delete your account.')
    // Re-authenticate with the current email. A wrong password throws here, before anything is deleted.
    await signInWithPassword(user.email, proof)
  } else if (!confirmWordOk(proof)) {
    throw new Error(`Type ${DELETE_WORD} to confirm.`)
  }
  const client = await sb()
  const { error } = await client.rpc('delete_my_account')
  if (error) throw error
  await client.auth.signOut({ scope: 'local' })
  clearDraft()
}
