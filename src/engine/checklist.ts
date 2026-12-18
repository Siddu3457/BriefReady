import type { Finding } from './ruleEngine'

export interface Item { id: string; key?: string; text: string; done: boolean }

// Only Confirmed findings become checklist items. The user's own items have no key.
export const CHECK_KEYS = ['deliverable', 'pages', 'features', 'mobile', 'accessibility', 'maintenance']
export const MAX_ITEMS = 30

export const itemText = (f: Finding) => `${f.name}: ${f.quote}`
// Items built from what the client confirmed are locked: they can be ticked, but not edited or removed.
export const isLocked = (i: Item) => Boolean(i.key)

// Locked items always follow the current Confirmed findings (text kept in step, ticks kept).
// The user's own items stay exactly as the user left them.
export function mergeChecklist(prev: Item[], found: Finding[]): Item[] {
  const confirmed = new Map(found.filter(f => f.label === 'confirmed' && CHECK_KEYS.includes(f.key)).map(f => [f.key, f]))
  const next: Item[] = []
  for (const i of prev) {
    if (!i.key) { next.push(i); continue }
    const f = confirmed.get(i.key)
    if (!f) continue
    next.push({ ...i, text: itemText(f) })
    confirmed.delete(i.key)
  }
  for (const f of confirmed.values()) next.push({ id: `auto-${f.key}`, key: f.key, text: itemText(f), done: false })
  return next
}
