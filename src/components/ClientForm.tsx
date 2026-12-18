import { useState } from 'react'
import { AutoTextarea } from './AutoTextarea'
import { CLIENT_LIMITS, clientProblems, type ClientInput } from '../lib/clients'

const FIELDS: { key: keyof ClientInput; label: string; type?: string; hint?: string; auto?: string }[] = [
  { key: 'name', label: 'Name', auto: 'off' },
  { key: 'company', label: 'Company', hint: 'Optional', auto: 'off' },
  { key: 'email', label: 'Email', type: 'email', hint: 'Optional', auto: 'off' },
  { key: 'phone', label: 'Phone', type: 'tel', hint: 'Optional', auto: 'off' },
]

// Add or edit a client. Checks the fields before calling onSave, and shows each problem under its field.
export default function ClientForm({ initial, submitLabel, busy, onSave, onCancel, idPrefix = 'client' }: {
  initial: ClientInput; submitLabel: string; busy: boolean; onSave: (c: ClientInput) => void; onCancel?: () => void; idPrefix?: string
}) {
  const [c, setC] = useState(initial)
  const [shown, setShown] = useState(false)
  const problems = shown ? clientProblems(c) : {}
  const set = (k: keyof ClientInput, v: string) => setC(x => ({ ...x, [k]: v }))

  function submit() {
    setShown(true)
    const p = clientProblems(c)
    const firstBad = (Object.keys(p) as (keyof ClientInput)[])[0]
    if (firstBad) { document.getElementById(`${idPrefix}-${firstBad}`)?.focus(); return }
    onSave(c)
  }

  const err = (k: keyof ClientInput) => problems[k] && <p id={`${idPrefix}-${k}-err`} className="mt-1 text-[14px] font-medium text-error">{problems[k]}</p>
  return (
    <form noValidate className="space-y-4" onSubmit={e => { e.preventDefault(); submit() }}>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(f => <div key={f.key}>
          <label htmlFor={`${idPrefix}-${f.key}`} className="font-medium">{f.label}{f.hint && <span className="font-normal text-muted"> · {f.hint}</span>}</label>
          <input id={`${idPrefix}-${f.key}`} type={f.type ?? 'text'} autoComplete={f.auto} className="field mt-1" maxLength={CLIENT_LIMITS[f.key]}
            value={c[f.key]} onChange={e => set(f.key, e.target.value)}
            aria-invalid={problems[f.key] ? true : undefined} aria-describedby={problems[f.key] ? `${idPrefix}-${f.key}-err` : undefined} />
          {err(f.key)}
        </div>)}
      </div>
      <div>
        <label htmlFor={`${idPrefix}-notes`} className="font-medium">Notes<span className="font-normal text-muted"> · Optional</span></label>
        <AutoTextarea id={`${idPrefix}-notes`} rows={3} className="field mt-1" maxLength={CLIENT_LIMITS.notes} value={c.notes} onChange={e => set('notes', e.target.value)}
          aria-invalid={problems.notes ? true : undefined} aria-describedby={problems.notes ? `${idPrefix}-notes-err` : undefined} />
        {err('notes')}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  )
}
