import type { Finding, Label } from '../engine/ruleEngine'
import type { ExportData } from '../engine/exportMarkdown'

const WORD: Record<Label, string> = { confirmed: '✓ Confirmed', unclear: '? Unclear', missing: '✕ Missing' }

// Only shown when printing (or saving as PDF from the print dialog). Plain black on white, no app chrome.
export default function PrintBrief({ data, found }: { data: ExportData; found: Finding[] }) {
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <article className="print-brief hidden bg-white text-black print:block">
      <header className="mb-6 flex items-end justify-between border-b-2 border-black pb-3">
        <div>
          <p className="text-xs uppercase tracking-widest">BriefReady</p>
          <h1 className="text-3xl font-semibold">Project brief</h1>
        </div>
        <p className="text-sm">{date}</p>
      </header>

      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Original request</h2>
        <blockquote className="whitespace-pre-wrap border-l-4 border-black pl-4 italic">{data.original}</blockquote>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-lg font-semibold">Brief</h2>
        <table className="w-full border-collapse text-sm">
          <thead><tr className="border-b border-black text-left"><th className="py-1 pr-3">Decision</th><th className="py-1 pr-3">Status</th><th className="py-1">Detail</th></tr></thead>
          <tbody>
            {data.fields.map((f, i) => (
              <tr key={f.name} className="break-inside-avoid border-b border-gray-400 align-top">
                <td className="py-1.5 pr-3 font-semibold">{f.name}</td>
                <td className="py-1.5 pr-3 whitespace-nowrap">{f.source === 'you' ? '✎ Added by you' : WORD[found[i]?.label ?? 'missing']}</td>
                <td className={`py-1.5 ${f.value === 'To be confirmed' ? 'italic' : ''}`}>{f.value}{f.source === 'you' && <span className="block text-xs italic">Not stated by the client</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Deliverables checklist</h2>
        {data.checklist.length
          ? <ul className="space-y-1">{data.checklist.map(c => <li key={c.text}>{c.done ? '☑' : '☐'} {c.text}</li>)}</ul>
          : <p>Nothing confirmed yet.</p>}
      </section>

      <section className="mb-6 break-inside-avoid">
        <h2 className="mb-2 text-lg font-semibold">Questions for the client</h2>
        {data.questions.length
          ? <ol className="list-decimal space-y-1 pl-6">{data.questions.map(q => <li key={q.text}>{q.text} <span className="text-xs">({q.priority})</span></li>)}</ol>
          : <p>Everything is confirmed.</p>}
      </section>

      <p className="border-t border-black pt-2 text-xs">Draft for your review, not a contract. Only details the client stated are filled in; everything else reads “To be confirmed”.</p>
    </article>
  )
}
