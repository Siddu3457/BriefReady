// Form checks and friendly error wording for the sign-in screens. Pure functions, tested in validate.test.ts.

export const MIN_PASSWORD = 8

export function emailProblem(email: string): string | null {
  const e = email.trim()
  if (!e) return 'Enter your email address.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Enter an email address like name@example.com.'
  return null
}

export function passwordProblem(password: string): string | null {
  if (!password) return 'Enter a password.'
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters (${password.length} so far).`
  return null
}

// Supabase error messages, rewritten to say what happened and how to fix it.
export function authMessage(err: unknown): string {
  const raw = (err as { message?: string })?.message ?? ''
  const m = raw.toLowerCase()
  if (m.includes('invalid login credentials')) return 'That email and password do not match. Check them, or reset your password.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for our link.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'An account with this email already exists. Sign in instead.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Wait a minute, then try again.'
  if (m.includes('failed to fetch') || m.includes('network')) return 'Could not reach the server. Check your connection and try again.'
  if (m.includes('jwt expired') || m.includes('invalid jwt') || m.includes('refresh token')) return 'Your sign-in has expired. Sign out and sign in again.'
  if (m.includes('took too long')) return 'The server took too long to answer. Check your connection and try again.'
  if (m.includes('provider is not enabled')) return 'Google sign-in is not switched on for this site yet. Use email instead.'
  if (m.includes('password')) return raw
  return raw || 'Something went wrong. Please try again.'
}

// A checklist item the user adds: real words, not a stray keystroke, and not already on the list.
export const ITEM_MAX = 200
export function itemProblem(text: string, existing: string[] = []): string | null {
  const t = text.trim().replace(/\s+/g, ' ')
  if (!t) return 'Type an item first, then press Add.'
  if (t.length > ITEM_MAX) return `Keep an item under ${ITEM_MAX} characters (${t.length} so far).`
  if (!/[\p{L}\p{M}]{3}/u.test(t)) return 'Use at least one real word, like “Send invoice”.'
  if (/[^\p{L}\p{N}\p{M}\s.,'’"“”()\-/&:%₹+#!?]/u.test(t)) return 'Use words only, with no stray symbols, like “Send invoice”.'
  // A Latin-letter word of 3+ lowercase letters with no vowel is almost always a mash of the keyboard (ABBREVIATIONS in capitals are fine).
  if (t.split(/[^A-Za-z]+/).some(w => w.length >= 3 && w === w.toLowerCase() && !/[aeiouy]/.test(w))) return 'That does not look like a real word. Write the item in plain words.'
  if (existing.some(e => e.trim().replace(/\s+/g, ' ').toLowerCase() === t.toLowerCase())) return 'That item is already on the list.'
  return null
}
