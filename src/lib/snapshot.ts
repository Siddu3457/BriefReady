import type { Finding } from '../engine/ruleEngine'
import type { Item } from '../engine/checklist'

// Everything needed to reopen a brief. The original request is kept apart, because saving it is a separate choice.
export type Snapshot = {
  v: 1
  found: Finding[]
  edits: Record<string, string>
  items: Item[]
  removed: string[]
  qEdits: Record<string, string>
  qOff: Record<string, boolean>
  chat: boolean
}

// Which saved brief is open, if any: its title for the printed copy, and its client for the questions message.
// The client's details are looked up in the browser and never sent to the AI.
export type Opened = { title: string; clientId: string | null }

// The workspace registers itself here so other screens can read or load a brief without prop drilling.
type Bridge = { snapshot: () => { snap: Snapshot; text: string; input: string; step: number } | null; load: (snap: Snapshot, text: string, step?: number, opened?: Opened | null) => void; example: () => void; startNew: (clientId: string) => void }
let bridge: Bridge | null = null
export const registerWorkspace = (b: Bridge | null) => { bridge = b }
export const currentWork = () => bridge?.snapshot() ?? null
export const loadWork = (snap: Snapshot, text: string, step = 2, opened: Opened | null = null) => bridge?.load(snap, text, step, opened)
// "New brief" on a client page: a blank paste screen, with that client already chosen for saving.
export const startBriefFor = (clientId: string) => bridge?.startNew(clientId)
// "See an example" on the landing page: check a sample request straight away.
export const startExample = () => bridge?.example()

// Google sign-in leaves the page. Keep the work for this tab only, so the brief is still there on return.
const PENDING = 'briefready-pending'
export function stashWork() {
  const w = currentWork()
  if (!w) return
  try { sessionStorage.setItem(PENDING, JSON.stringify(w)) } catch { /* storage blocked: the work is lost on redirect */ }
}
export function takeStash(): { snap: Snapshot; text: string; input: string; step: number } | null {
  try {
    const raw = sessionStorage.getItem(PENDING)
    sessionStorage.removeItem(PENDING)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}
