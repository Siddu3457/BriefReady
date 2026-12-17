import type { Finding } from '../engine/ruleEngine'

// Checks on what the user pastes or uploads, so bad input gets a plain answer instead of a confusing result.

// Real text has letters in some script (Latin, Devanagari and so on). A binary file read as text is full of
// control characters and U+FFFD replacement marks. Either way, it is not a client's message.
export function looksLikeText(t: string): boolean {
  if (!/\p{L}/u.test(t)) return false
  const sample = t.slice(0, 4000)
  let bad = 0
  for (const ch of sample) {
    const c = ch.codePointAt(0)!
    if (c === 0xfffd || (c < 32 && c !== 9 && c !== 10 && c !== 13)) bad++
  }
  return bad / sample.length < 0.02
}

// Nothing at all was found (every decision is Missing): probably not a client request.
export const nothingFound = (found: Finding[]) => found.length > 0 && found.every(f => f.label === 'missing')

// Said when text was cut to fit the box; '' when it fitted.
export function overLimitNote(length: number, limit: number): string {
  if (length <= limit) return ''
  return `Only the first ${limit.toLocaleString('en-IN')} characters were kept (it had ${length.toLocaleString('en-IN')}). Trim older messages if something is missing.`
}
