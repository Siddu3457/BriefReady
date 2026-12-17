// Personal details are masked before any text goes to an AI provider, and put back in the AI's answer.
// Pure code with no browser or server imports: the browser masks before calling /api/ai, and the server
// masks again (in case another client calls the route), so the provider only ever sees placeholders.
//
// What counts: email addresses, card numbers, Aadhaar-style 12-digit IDs, PAN numbers and phone numbers.
// Money and dates stay as they are (they matter for the brief and have too few digits to look like a phone).

export type PiiKind = 'email' | 'card' | 'id' | 'pan' | 'phone'
export type Masked = { text: string; map: Record<string, string>; counts: Partial<Record<PiiKind, number>> }

const WORD: Record<PiiKind, string> = { email: 'email', card: 'card number', id: 'ID number', pan: 'PAN', phone: 'phone' }
// Order matters: longer, more specific shapes first, so a card number is not read as two phone numbers.
const PATTERNS: [PiiKind, RegExp][] = [
  ['email', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g],
  ['card', /(?<![\d+])\d{4}[ -]?\d{4}[ -]?\d{4}[ -]?\d{4}(?:[ -]?\d{1,3})?(?!\d)/g],
  ['id', /(?<![\d+])[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}(?!\d)/g],
  ['pan', /\b[A-Z]{5}\d{4}[A-Z]\b/g],
  // A phone: optional +country code, then 10 to 13 digits that may be split by spaces, dots, dashes or brackets.
  ['phone', /(?<![\w+])(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,5}\)[ .-]?)?\d(?:[ .-]?\d){7,12}(?![\w])/g],
]
const digits = (s: string) => s.replace(/\D/g, '').length
// A run of 10+ digits is only a phone when it looks like one, so a range such as "30000-50000" stays as money:
// a country code or brackets, a leading 0, an Indian mobile (starts 6 to 9), 3-3-4 groups, or no separators at all.
const looksLikePhone = (s: string) => digits(s) >= 10 && digits(s) <= 13 &&
  (/^[+(0]/.test(s) || /^[6-9]/.test(s) || /^\d{3}[ .-]\d{3}[ .-]\d{4}$/.test(s) || /^\d+$/.test(s))
// Placeholders look like "[email 1]": no pattern above matches them, so masking twice changes nothing.
const PLACEHOLDER = /\[(email|card number|ID number|PAN|phone) \d+\]/g

export function maskPii(input: string): Masked {
  const map: Record<string, string> = {}
  const counts: Masked['counts'] = {}
  const seen = new Map<string, string>()
  let text = input
  for (const [kind, re] of PATTERNS) {
    text = text.replace(re, found => {
      if (kind === 'phone' && !looksLikePhone(found)) return found
      const prev = seen.get(found)
      if (prev) return prev
      counts[kind] = (counts[kind] ?? 0) + 1
      const tag = `[${WORD[kind]} ${counts[kind]}]`
      seen.set(found, tag); map[tag] = found
      return tag
    })
  }
  return { text, map, counts }
}

export const maskedCount = (m: Pick<Masked, 'counts'>) => Object.values(m.counts).reduce((a, b) => a + (b ?? 0), 0)

// Put the real details back into every string of an AI answer (any shape of JSON).
export function unmaskPii<T>(value: T, map: Record<string, string>): T {
  if (!Object.keys(map).length) return value
  if (typeof value === 'string') return value.replace(PLACEHOLDER, tag => map[tag] ?? tag) as T
  if (Array.isArray(value)) return value.map(v => unmaskPii(v, map)) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unmaskPii(v, map)])) as T
  return value
}

// "2 emails and 1 phone number", for the notice shown to the user.
export function describeMasked(counts: Masked['counts']): string {
  const names: Record<PiiKind, [string, string]> = {
    email: ['email address', 'email addresses'], phone: ['phone number', 'phone numbers'], card: ['card number', 'card numbers'],
    id: ['ID number', 'ID numbers'], pan: ['PAN number', 'PAN numbers'],
  }
  const parts = (Object.keys(names) as PiiKind[]).filter(k => counts[k]).map(k => `${counts[k]} ${names[k][counts[k] === 1 ? 0 : 1]}`)
  return parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
