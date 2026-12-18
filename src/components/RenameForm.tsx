import { useRef, useState } from 'react'
import { checkTitle, TITLE_LIMIT } from '../lib/briefs'

// Inline rename: Enter or Save saves, Escape or Cancel closes. Empty names are refused, and a second press while saving is ignored.
export default function RenameForm({ id, initial, onSave, onCancel }: { id: string; initial: string; onSave: (title: string) => Promise<void>; onCancel: () => void }) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)

  async function submit() {
    if (lock.current) return
    const c = checkTitle(value)
    if (!c.ok) { setError(c.message); return }
    if (c.title === initial) { onCancel(); return }
    lock.current = true; setSaving(true); setError('')
    try { await onSave(c.title) }
    catch (e) { setError(`Could not rename. ${e instanceof Error ? e.message : ''}`.trim()); lock.current = false; setSaving(false) }
  }

  return <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); submit() }} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onCancel() } }}>
    <div className="min-w-0 flex-1">
      <label htmlFor={`t-${id}`} className="text-[14px] font-medium">New name</label>
      <input id={`t-${id}`} autoFocus onFocus={e => e.currentTarget.select()} className="field mt-1" maxLength={TITLE_LIMIT} value={value}
        aria-invalid={!!error} aria-describedby={error ? `te-${id}` : undefined} onChange={e => { setValue(e.target.value); setError('') }} />
      {error && <p id={`te-${id}`} role="alert" className="mt-1 text-[14px] font-medium text-error">{error}</p>}
    </div>
    <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
    <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>Cancel</button>
  </form>
}
