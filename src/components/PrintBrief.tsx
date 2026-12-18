import { doneCount } from '../engine/exportMarkdown'
import { useEffect } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import type { ExportData } from '../engine/exportMarkdown'
import type { Client } from '../lib/clients'

const WORD: Record<Label, string> = { confirmed: 'Confirmed', unclear: 'To confirm', missing: 'To confirm' }

// A safe file name for "Save as PDF": the print dialog suggests the page title.
export function pdfName(title?: string, client?: string | null): string {
  const clean = (s: string) => s.replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim()
  const parts = [clean(title || 'Project brief'), client ? clean(client) : ''].filter(Boolean)
  return parts.join(' - ').slice(0, 100) || 'Project brief'
}

// Only shown when printing (or saving as PDF from the print dialog). Plain black on white, no app chrome.
// Written for the client to read: no internal priority labels, and open points listed plainly.
export default function PrintBrief({ data, found, title, client }: { data: ExportData; found: Finding[]; title?: string; client?: Client | null }) {
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  const name = title?.trim() || 'Project brief'

  // While the print dialog is open, the page title becomes the suggested PDF file name.
  useEffect(() => {
    let before = ''
    const start = () => { before = document.title; document.title = pdfName(title, client?.name) }
    const end = () => { if (before) document.title = before }
    window.addEventListener('beforeprint', start)
    window.addEventListener('afterprint', end)
    return () => { window.removeEventListener('beforeprint', start); window.removeEventListener('afterprint', end) }
  }, [title, client?.name])

  // Like the screen, an unmentioned style is not a gap worth printing.
  const rows = data.fields.map((f, i) => ({ ...f, key: found[i]?.key, label: found[i]?.label ?? ('missing' as Label) }))
    .filter(r => !(r.key === 'style' && r.label === 'missing' && r.source !== 'you'))
  const agreed = rows.filter(r => r.source === 'you' || r.label === 'confirmed').length
  const open = rows.length - agreed
  const preparedFor = client ? [client.name, client.company].filter(Boolean).join(', ') : ''

  return (
    <article className="print-brief hidden bg-white text-black print:block">
      <header className="mb-6 border-b-2 border-black pb-3">
        {title?.trim() && <p className="text-xs uppercase tracking-widest">Project brief</p>}
        <h1 className="mt-1 text-3xl font-semibold leading-tight">{name}</h1>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-sm">
          {preparedFor && <><dt className="font-semibold">Prepared for</dt><dd>{preparedFor}</dd></>}
          <dt className="font-semibold">Date</dt><dd>{date}</dd>
          <dt className="font-semibold">Summary</dt><dd>{agreed} of {rows.length} points agreed{open ? `, ${open} still to confirm` : ''}</dd>
        </dl>
      </header>

      <section className="mb-6">
        <h2 className="mb-2 text-lg font-semibold">The brief</h2>
        <table className="w-full border-collapse text-sm">
          <thead className="table-header-group"><tr className="border-b border-black text-left"><th className="w-[26%] py-1 pr-3">Point</th><th className="w-[16%] py-1 pr-3">Status</th><th className="py-1">Detail</th></tr></thead>
          <tbody>
            {rows.map(f => (
              <tr key={f.name} className="break-inside-avoid border-b border-gray-400 align-top">
                <td className="py-1.5 pr-3 font-semibold">{f.name}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">{f.source === 'you' ? 'Proposed' : WORD[f.label]}</td>
                <td className={`py-1.5 ${f.value === 'To be confirmed' ? 'italic' : ''}`}>{f.value}{f.source === 'you' && <span className="block text-xs italic">Proposed by me, please confirm</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {data.questions.length > 0 && <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Still to confirm</h2>
        <ol className="list-decimal space-y-1 pl-6">{data.questions.map(q => <li key={q.text}>{q.text}</li>)}</ol>
      </section>}

      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Deliverables{data.checklist.length > 0 && <span className="font-normal"> ({doneCount(data.checklist)})</span>}</h2>
        {data.checklist.length
          ? <ul className="space-y-1">{data.checklist.map(c => <li key={c.text}>{c.done ? '☑' : '☐'} {c.text}</li>)}</ul>
          : <p>To be agreed.</p>}
      </section>

      {data.original.trim() && <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Your original request</h2>
        <blockquote className="whitespace-pre-wrap border-l-4 border-black pl-4 text-sm italic">{data.original}</blockquote>
      </section>}

      <p className="border-t border-black pt-2 text-xs">Draft for review, not a contract. Points marked “To confirm” were not clearly stated yet; points marked “Proposed” are my suggestion.</p>
    </article>
  )
}
