import { useEffect, useState } from 'react'

// A tiny hash router: "#/login", "#/account" and so on. Hash routes need no server rewrite rules,
// and they never clash with the "?code=" Supabase adds to the URL when a sign-in link brings the user back.
export type Route = { path: string; query: URLSearchParams }

function read(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [path, q = ''] = raw.split('?')
  return { path: path || '/', query: new URLSearchParams(q) }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function navigate(to: string) {
  if (window.location.hash.replace(/^#/, '') === to) return
  window.location.hash = to
  window.scrollTo(0, 0)
}

// An expired or reused email link comes back as "#error=...&error_description=..." (or "?error=..."). Without this,
// the hash router would read that as an unknown page and the user would see no message at all.
const AUTH_ERROR = 'briefready-auth-error'
export function captureAuthError() {
  const params = new URLSearchParams(window.location.hash.replace(/^#\/?/, '').split('?').pop() ?? '')
  const search = new URLSearchParams(window.location.search)
  const desc = params.get('error_description') ?? search.get('error_description')
  const code = params.get('error_code') ?? search.get('error_code') ?? params.get('error') ?? search.get('error')
  if (!desc && !code) return
  const msg = code === 'otp_expired' || /expired|invalid/i.test(desc ?? '')
    ? 'That email link has expired or was already used. Request a new one below.'
    : `Sign-in did not finish: ${desc ?? code}. Please try again.`
  setAuthNotice(msg)
  history.replaceState(null, '', window.location.origin + window.location.pathname + '#/login')
}
export function setAuthNotice(msg: string) { try { sessionStorage.setItem(AUTH_ERROR, msg) } catch { /* ignore */ } }
export function takeAuthNotice(): string {
  try { const m = sessionStorage.getItem(AUTH_ERROR) ?? ''; sessionStorage.removeItem(AUTH_ERROR); return m } catch { return '' }
}

// Where to go once a sign-in finishes. Kept for the tab only, never in the URL.
const AFTER = 'briefready-after-auth'
export function rememberReturn(path: string) { try { sessionStorage.setItem(AFTER, path) } catch { /* ignore */ } }
export function takeReturn(fallback = '/'): string {
  try { const p = sessionStorage.getItem(AFTER); sessionStorage.removeItem(AFTER); return p || fallback } catch { return fallback }
}
