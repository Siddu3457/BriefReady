import { useSyncExternalStore } from 'react'

// The sidebar shows the five steps, but the steps live in the workspace. The workspace publishes them here.
export type NavState = { step: number; reached: number; has: boolean; go: (i: number) => void }
let state: NavState = { step: 0, reached: 0, has: false, go: () => {} }
const subs = new Set<() => void>()

export function publishNav(next: NavState) {
  if (next.step === state.step && next.reached === state.reached && next.has === state.has && next.go === state.go) return
  state = next
  subs.forEach(f => f())
}
export const useNav = () => useSyncExternalStore(cb => { subs.add(cb); return () => { subs.delete(cb) } }, () => state)
