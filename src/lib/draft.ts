import type { Snapshot, Opened } from './snapshot'
import type { ThreadResult } from '../engine/thread'
import type { Change } from '../engine/replyLoop'

// The work in progress, kept for this browser tab only (sessionStorage), so a refresh or an accidental reload
// does not throw away a checked request. It is never sent anywhere, and signing out clears it.
export type Draft = {
  v: 1
  snap: Snapshot
  text: string
  input: string
  step: number
  reached: number
  thread: ThreadResult | null
  opened: Opened | null
  reply: string
  changes: Change[] | null
}

const KEY = 'briefready-work'

// Only a draft whose shape we recognise is restored; anything else (an older version, a hand-edited value) is dropped.
export function parseDraft(raw: string | null): Draft | null {
  if (!raw) return null
  try {
    const d = JSON.parse(raw) as Partial<Draft>
    if (!d || d.v !== 1 || typeof d.text !== 'string' || typeof d.input !== 'string' || !d.snap || !Array.isArray(d.snap.found)) return null
    const step = Number.isInteger(d.step) ? Math.min(4, Math.max(0, d.step!)) : 0
    const reached = Number.isInteger(d.reached) ? Math.min(4, Math.max(step, d.reached!)) : step
    // A result screen needs a result; without one, go back to the paste box and keep what was typed.
    const hasResult = d.snap.found.length > 0
    return {
      v: 1, snap: d.snap as Snapshot, text: d.text, input: d.input,
      step: hasResult ? step : 0, reached: hasResult ? reached : 0,
      thread: d.thread && Array.isArray(d.thread.messages) ? d.thread : null,
      opened: d.opened && typeof d.opened.title === 'string' ? d.opened : null,
      reply: typeof d.reply === 'string' ? d.reply : '',
      changes: Array.isArray(d.changes) ? d.changes : null,
    }
  } catch { return null }
}

export function saveDraft(d: Draft | null) {
  try {
    if (!d || (!d.input.trim() && !d.snap.found.length)) sessionStorage.removeItem(KEY)
    else sessionStorage.setItem(KEY, JSON.stringify(d))
  } catch { /* storage full or blocked: the work just isn't kept across a reload */ }
}

export function loadDraft(): Draft | null {
  try { return parseDraft(sessionStorage.getItem(KEY)) } catch { return null }
}

export function clearDraft() {
  try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
}
