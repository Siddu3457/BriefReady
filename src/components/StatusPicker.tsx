import { BRIEF_STATUSES, type BriefStatus } from '../lib/briefs'

// Draft, Sent or Approved: one click changes it. Indigo and grey only, like the other status labels.
export default function StatusPicker({ value, title, busy, onChange }: { value: BriefStatus; title: string; busy?: boolean; onChange: (s: BriefStatus) => void }) {
  return (
    <div role="group" aria-label={`Status of ${title}`} className="inline-flex overflow-hidden rounded-full border border-line text-[13px]">
      {BRIEF_STATUSES.map(s => {
        const on = s.value === value
        return <button key={s.value} type="button" aria-pressed={on} disabled={busy}
          onClick={() => { if (!on) onChange(s.value) }}
          className={`min-h-8 cursor-pointer px-3 font-medium transition-colors disabled:cursor-wait ${on
            ? s.value === 'approved' ? 'bg-accent text-surface' : s.value === 'sent' ? 'bg-accent/15 text-accent' : 'bg-raised text-heading'
            : 'text-muted hover:bg-raised hover:text-heading'}`}>{s.label}</button>
      })}
    </div>
  )
}
