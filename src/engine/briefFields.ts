import type { Finding } from './ruleEngine'

// Where a brief field's text comes from:
//   client = the client's own words (only Confirmed findings)
//   you    = typed by the user, so it must never be presented as something the client said
//   open   = nothing yet, shown as "To be confirmed"
export type Source = 'client' | 'you' | 'open'

export const clientWords = (f: Finding) => (f.label === 'confirmed' ? f.quote : '')

export function fieldSource(f: Finding, edit: string | undefined): { value: string; source: Source } {
  const client = clientWords(f).trim()
  const shown = (edit ?? client).trim()
  if (!shown) return { value: 'To be confirmed', source: 'open' }
  if (edit !== undefined && shown !== client) return { value: shown, source: 'you' }
  return { value: shown, source: 'client' }
}

export const NOT_FROM_CLIENT = 'added by you, not stated by the client'
