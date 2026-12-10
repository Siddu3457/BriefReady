import type { Finding } from './ruleEngine'

export interface Item { id: string; key?: string; text: string; done: boolean }

// Only Confirmed findings become checklist items. The user's own items have no key.
export const CHECK_KEYS = ['deliverable', 'pages', 'features', 'mobile', 'accessibility', 'maintenance']
export const MAX_ITEMS = 30

export const itemText = (f: Finding) => `${f.name}: ${f.quote}`

// Adds items for newly Confirmed findings and leaves everything the user edited, ticked, added or removed alone.
export function mergeChecklist(prev: Item[], found: Finding[], removed: string[]): Item[] {
  const have = new Set(prev.map(i => i.key).filter(Boolean))
  const next = [...prev]
  for (const f of found) {
    if (f.label !== 'confirmed' || !CHECK_KEYS.includes(f.key) || have.has(f.key) || removed.includes(f.key)) continue
    next.push({ id: `auto-${f.key}`, key: f.key, text: itemText(f), done: false })
  }
  return next
}
