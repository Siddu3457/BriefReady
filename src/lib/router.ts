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

// Where to go once a sign-in finishes. Kept for the tab only, never in the URL.
const AFTER = 'briefready-after-auth'
export function rememberReturn(path: string) { try { sessionStorage.setItem(AFTER, path) } catch { /* ignore */ } }
export function takeReturn(fallback = '/'): string {
  try { const p = sessionStorage.getItem(AFTER); sessionStorage.removeItem(AFTER); return p || fallback } catch { return fallback }
}
