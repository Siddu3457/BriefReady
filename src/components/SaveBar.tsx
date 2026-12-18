import { IconSave, IconTick } from './Icons'
import { Arrow } from './Arrow'

// "Just now", "2 min ago", "1 h ago". Used by the saved state of the Brief screen.
export function savedAgo(savedAt: number, now: number): string {
  const s = Math.max(0, Math.round((now - savedAt) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  return `${Math.round(m / 60)} h ago`
}

export type SaveState = 'idle' | 'open' | 'busy' | 'saved'

// The save prompt on the Brief screen. Signed in: one clear button, then a Saved state. Guest: a prompt to sign in.
// It shows nowhere when accounts are not set up.
export default function SaveBar({ configured, signedIn, state, savedAt, now, onSave, onSignIn, compact = false }: {
  configured: boolean; signedIn: boolean; state: SaveState; savedAt: number | null; now: number
  onSave: () => void; onSignIn: () => void; compact?: boolean
}) {
  if (!configured) return null
  const box = `flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-accent/50 bg-tint px-4 ${compact ? 'py-2.5' : 'py-3'}`
  if (!signedIn) return (
    <div data-testid="save-bar" data-state="guest" className={box}>
      <p className="text-[15px]"><b className="font-semibold text-heading">{compact ? 'Sign in to save this brief' : 'Sign in to save this brief.'}</b>{!compact && <span className="text-muted"> Your work here stays in this tab, and it will still be here after you sign in.</span>}</p>
      <a href="#/login" onClick={onSignIn} className="btn btn-primary">Sign in to save<Arrow /></a>
    </div>
  )
  if (state === 'saved' && savedAt != null) return (
    <div data-testid="save-bar" data-state="saved" className={box}>
      <p role="status" className="flex items-center gap-2 text-[15px] font-semibold text-heading"><IconTick className="size-4 text-accent" />Saved {savedAgo(savedAt, now)}
        <a href="#/account" className="link ml-2 font-normal">See it in My briefs</a></p>
      <button type="button" className="btn btn-ghost" onClick={onSave}>Save another copy</button>
    </div>
  )
  if (state === 'open') return null
  return (
    <div data-testid="save-bar" data-state={state} className={box}>
      <p className="text-[15px]"><b className="font-semibold text-heading">Keep this brief</b>{!compact && <span className="text-muted"> Save it to your account to find it later in My briefs.</span>}</p>
      <button type="button" className="btn btn-primary" disabled={state === 'busy'} aria-busy={state === 'busy'} onClick={onSave}><IconSave className="size-4" />{state === 'busy' ? 'Saving…' : 'Save to my account'}</button>
    </div>
  )
}
