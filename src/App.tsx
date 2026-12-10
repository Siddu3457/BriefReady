import { useEffect, useRef, useState } from 'react'
import { SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { analyze, type Finding, type Label } from './engine/ruleEngine'
import { applyReply, type Change } from './engine/replyLoop'
import { rankQuestions, formatMessage, type Priority } from './engine/questions'
import { toMarkdown } from './engine/exportMarkdown'
import AccuracyPanel from './components/AccuracyPanel'
import { mergeChecklist, MAX_ITEMS, type Item } from './engine/checklist'

const BADGE: Record<Priority, string> = {
  High: 'bg-rose-800 text-white',
  Medium: 'bg-amber-700 text-white',
  Low: 'bg-slate-600 text-white',
}

const STEPS = [
  ['01', 'Paste', 'Paste the client’s message', 'Copy it from WhatsApp, email or anywhere. Or try an example.'],
  ['02', 'Check', 'What did the client really say?', 'Green is decided. Yellow is too vague. Red was never mentioned.'],
  ['03', 'Brief', 'Your project brief', 'Only the client’s own words are filled in. Edit anything.'],
  ['04', 'Ask', 'Ask what is still open', 'Pick email or chat, copy the message and send it.'],
  ['05', 'Update', 'Got a reply?', 'Paste it here and watch the open items get filled.'],
]
const KIND: Record<Label, { title: string; box: string; num: string }> = {
  confirmed: { title: '✓ Confirmed', box: 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950', num: 'from-emerald-800 to-emerald-900' },
  unclear: { title: '? Unclear', box: 'border-amber-400 bg-amber-50 dark:bg-amber-950', num: 'from-amber-700 to-amber-800' },
  missing: { title: '✕ Missing', box: 'border-rose-400 bg-rose-50 dark:bg-rose-950', num: 'from-rose-800 to-rose-900' },
}
const LABELS = ['confirmed', 'unclear', 'missing'] as const
const MARK: Record<Label, string> = { confirmed: 'bg-emerald-300 text-slate-900 underline decoration-solid decoration-emerald-900', unclear: 'bg-amber-300 text-slate-900 underline decoration-dotted decoration-2 decoration-amber-900', missing: '' }

export default function App() {
  const [step, setStep] = useState(0)
  const [dark, setDark] = useState(false)
  const [input, setInput] = useState('')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Finding[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [items, setItems] = useState<Item[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const nextId = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  // Each step replaces the content on screen, so move focus to its heading; keyboard and screen-reader users land on the new step.
  useEffect(() => { if (first.current) { first.current = false; return } heading.current?.focus() }, [step])
  const [chat, setChat] = useState(false)
  const [reply, setReply] = useState('')
  const [changes, setChanges] = useState<Change[] | null>(null)
  const [pick, setPick] = useState('pages')
  const [note, setNote] = useState('')
  const [qEdits, setQEdits] = useState<Record<string, string>>({})
  const [qOff, setQOff] = useState<Record<string, boolean>>({})

  const value = (f: Finding) => edits[f.key] ?? (f.label === 'confirmed' ? f.quote : 'To be confirmed')
  const ranked = rankQuestions(found)
  const qText = (q: { key: string; text: string }) => qEdits[q.key] ?? q.text
  const chosen = ranked.filter(q => !qOff[q.key])
  const message = formatMessage(chosen.map(qText).filter(t => t.trim()), chat ? 'chat' : 'email')
  // Style is not one of the 13 decisions, so an absent style is not a gap worth showing
  const shown = found.filter(f => !(f.key === 'style' && f.label === 'missing'))
  const openNames = shown.filter(f => f.label !== 'confirmed' && f.key !== 'deliverable').map(f => f.name)

  // New Confirmed findings (after Check, a manual confirm or a client reply) join the checklist; the user's edits stay.
  useEffect(() => { setItems(prev => mergeChecklist(prev, found, removed)) }, [found, removed])

  const go = (i: number) => { setStep(i); setNote('') }
  function run() {
    if (!input.trim()) return setNote('Paste a message first, or choose an example.')
    setText(input); setFound(analyze(input)); setEdits({}); setItems([]); setRemoved([]); setDraft(''); setQEdits({}); setQOff({}); setChanges(null); setReply(''); go(1)
  }
  async function copy(s: string) {
    try { await navigator.clipboard.writeText(s); setNote('Copied!') } catch { setNote('Copy failed. Select the text and copy it.') }
  }
  const exportData = () => ({
    original: text,
    fields: found.map(f => ({ name: f.name, value: value(f) })),
    checklist: items.filter(i => i.text.trim()).map(i => ({ text: i.text, done: i.done })),
    questions: chosen.map(q => ({ text: qText(q), priority: q.priority })),
  })
  function download() {
    const url = URL.createObjectURL(new Blob([toMarkdown(exportData())], { type: 'text/markdown' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'project-brief.md'; a.click()
    URL.revokeObjectURL(url)
    setNote('Downloaded project-brief.md')
  }
  function addItem() {
    if (!draft.trim()) return
    if (items.length >= MAX_ITEMS) return setNote(`A checklist can hold ${MAX_ITEMS} items.`)
    setItems([...items, { id: `u${nextId.current++}`, text: draft.trim(), done: false }]); setDraft('')
  }
  function removeItem(i: Item) {
    setItems(items.filter(x => x.id !== i.id))
    if (i.key) setRemoved([...removed, i.key])
  }
  function promote() {
    const quote = window.getSelection()?.toString().trim() ?? ''
    if (!quote || !text.includes(quote)) return setNote('First highlight some words in the client’s message.')
    setFound(found.map(f => f.key === pick ? { ...f, label: 'confirmed', quote, fromReply: false } : f))
    setNote('Marked as confirmed.')
  }
  function update() {
    if (!reply.trim()) return setNote('Paste the client’s reply first.')
    const result = applyReply(found, reply)
    setFound(result.findings); setChanges(result.changes)
    const n = result.changes.length
    setNote(n ? `${n} open item${n === 1 ? '' : 's'} updated from the reply.` : 'The reply did not answer any open item.')
  }
  function highlighted() {
    const info = new Map<string, { label: Label; names: string[] }>()
    for (const f of found) {
      if (f.fromReply) continue
      for (const q of [f.quote, ...(f.also ?? [])]) {
        if (!q) continue
        const prev = info.get(q)
        info.set(q, { label: prev?.label === 'confirmed' ? 'confirmed' : f.label, names: [...(prev?.names ?? []), f.name] })
      }
    }
    // Longest phrases first, so a short phrase never splits a longer one
    const quotes = [...info.keys()].sort((a, b) => b.length - a.length).map(q => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    if (!quotes.length) return text
    return text.split(new RegExp(`(${quotes.join('|')})`)).map((p, i) => {
      const k = i % 2 ? info.get(p) : undefined
      return k ? <mark key={i} title={`${k.names.join(', ')}: ${KIND[k.label].title.slice(2)}`} className={`rounded-md px-1 ${MARK[k.label]}`}>{p}</mark> : p
    })
  }

  const clientMessage = () => (
    <div className="lg:sticky lg:top-4">
      <h3 className="mb-1 text-sm font-semibold">Client’s message</h3>
      <p className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-4 text-lg leading-relaxed text-white lg:max-h-[60vh] dark:bg-slate-800">{highlighted()}</p>
      <p className="mt-2 flex flex-wrap gap-3 text-xs">
        <span><mark className={`rounded px-1 ${MARK.confirmed}`}>Confirmed</mark> clearly stated</span>
        <span><mark className={`rounded px-1 ${MARK.unclear}`}>Unclear</mark> vague or hedged</span>
      </p>
      {changes && reply && <p className="mt-2 max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-sm"><b>Client’s reply: </b>{reply}</p>}
    </div>
  )

  return (
    <div className={dark ? 'dark' : ''}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-4 py-2 font-bold text-slate-900 focus:not-sr-only focus:absolute focus:left-2 focus:top-2">Skip to main content</a>
      <div className="min-h-screen bg-[#f6f5f1] pb-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="border-b-2 border-amber-600 bg-[#0c1729] px-4 pt-5 pb-28 text-white">
          <div className="mx-auto max-w-6xl">
            <div className="flex items-center justify-between">
              <b className="text-xl">BriefReady</b>
              <button className="btn border-white/50" aria-pressed={dark} onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'}</button>
            </div>
            <h1 className="mt-10 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">Clear briefs, before the work begins.</h1>
            <p className="mt-4 max-w-xl text-lg">Paste their message. See what is decided, what is vague and what to ask next.</p>
          </div>
        </header>

        <main id="main" className="mx-auto -mt-16 max-w-6xl space-y-5 px-4">
          <nav aria-label="Steps" className="card grid grid-cols-5 gap-1 !p-2">
            {STEPS.map(([icon, name], i) => (
              <button key={name} disabled={i > 0 && !text} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}
                className={`cursor-pointer rounded-lg py-3 text-sm font-bold disabled:opacity-35 ${step === i ? 'primary' : ''}`}>
                <span aria-hidden="true" className="block text-xs tracking-widest opacity-60">{icon}</span>{name}
              </button>
            ))}
          </nav>

          <section key={step} className="card rise space-y-5">
            <div><h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">{STEPS[step][2]}</h2><p className="mt-1 opacity-70">{STEPS[step][3]}</p></div>

            {step === 0 && <>
              <textarea className="field text-lg" rows={6} maxLength={3000} aria-label="Client message" aria-describedby="status" value={input} onChange={e => setInput(e.target.value)} placeholder="Example: Build a modern website quickly." />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">Try:</span>
                {Object.entries(SAMPLES).map(([n, s]) => <button key={n} className="btn text-sm" onClick={() => setInput(s)}>{n}</button>)}
                <span className="ml-auto text-sm opacity-60">{input.length} / 3000</span>
              </div>
              <button className="btn primary w-full !py-4 text-lg" onClick={run}>Check this request →</button>
            </>}

            {step > 0 && <div className="grid items-start gap-5 lg:grid-cols-5"><aside className="lg:col-span-2">{clientMessage()}</aside><div className="space-y-5 lg:col-span-3">

            {step === 1 && <>
              <div className="grid grid-cols-3 gap-3">{LABELS.map(l => <div key={l} className={`rounded-lg bg-linear-to-br p-4 text-white ${KIND[l].num}`}><b className="block text-4xl">{shown.filter(f => f.label === l).length}</b>{KIND[l].title}</div>)}</div>
              {LABELS.map(l => <div key={l}>
                <h3 className="mb-2 font-bold">{KIND[l].title}</h3>
                <ul className="grid gap-3 sm:grid-cols-2">{shown.filter(f => f.label === l).map(f => <li key={f.key} className={`rounded-lg border-l-4 p-3 ${KIND[l].box}`}><b>{f.name}</b><span className="block text-sm opacity-75">{f.quote ? [f.quote, ...(f.also ?? [])].map(q => `“${q}”`).join(', ') : 'Not mentioned'}</span></li>)}</ul>
              </div>)}
              <details className="rounded-lg border-2 border-dashed border-slate-300 p-4">
                <summary className="cursor-pointer font-bold">Did we miss something?</summary>
                <p className="my-2 text-sm">Highlight words in the dark box above, choose what they answer, then confirm.</p>
                <div className="flex flex-wrap gap-2">
                  <select className="btn dark:bg-slate-900" aria-label="What the words answer" value={pick} onChange={e => setPick(e.target.value)}>{found.map(f => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
                  <button className="btn" onClick={promote}>Confirm selection</button>
                </div>
              </details>
            </>}

            {step === 2 && <>
              <div className="rounded-lg bg-emerald-50 p-4 text-slate-900 dark:bg-emerald-950 dark:text-slate-100">
                <h3 className="mb-1 font-bold">Deliverables checklist</h3>
                <p className="mb-3 text-sm">Built from what the client confirmed. Edit, tick, remove or add your own items.</p>
                {items.length ? <ul className="space-y-2">{items.map(i => <li key={i.id} className="flex items-center gap-2">
                  <input type="checkbox" aria-label={`Done: ${i.text}`} checked={i.done} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, done: e.target.checked } : x))} />
                  <input className={`field !p-2 text-sm ${i.done ? 'line-through opacity-60' : ''}`} aria-label="Checklist item" maxLength={200} value={i.text} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, text: e.target.value } : x))} />
                  <button className="btn !px-3" aria-label={`Remove: ${i.text}`} onClick={() => removeItem(i)}>✕</button>
                </li>)}</ul> : <p className="text-sm font-bold">Nothing confirmed yet. Add your own items below.</p>}
                <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); addItem() }}>
                  <input className="field !p-2 text-sm" aria-label="New checklist item" maxLength={200} placeholder="Add an item" value={draft} onChange={e => setDraft(e.target.value)} />
                  <button className="btn" type="submit">Add</button>
                </form>
                {openNames.length > 0 && <p className="mt-3 text-sm"><b>To be confirmed:</b> {openNames.join(', ')}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">{found.map(f => <label key={f.key} className="font-bold">{f.name}<input className={`field mt-1 ${value(f) === 'To be confirmed' ? 'opacity-60' : ''}`} value={value(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} /></label>)}</div>
              <div className="flex flex-wrap gap-2">
                <button className="btn" onClick={() => copy(toMarkdown(exportData()))}>Copy brief</button>
                <button className="btn" onClick={download}>Download .md</button>
              </div>
            </>}

            {step === 3 && (ranked.length ? <div className="space-y-5">
              <div>
                <p className="mb-2 text-sm">Ranked by how much each answer changes scope, cost and timeline. Edit the wording, or untick a question to leave it out.</p>
                <ol className="space-y-2">{ranked.map((q, i) => <li key={q.key} className={`rounded-lg bg-slate-50 p-3 dark:bg-slate-800 ${qOff[q.key] ? 'opacity-50' : ''}`}>
                  <div className="mb-1 flex items-center gap-2">
                    <input type="checkbox" id={`ask-${q.key}`} checked={!qOff[q.key]} onChange={e => setQOff({ ...qOff, [q.key]: !e.target.checked })} />
                    <label htmlFor={`ask-${q.key}`} className="font-bold">{i + 1}. {q.name}</label>
                    <span className={`ml-auto rounded px-2 py-0.5 text-xs font-bold ${BADGE[q.priority]}`}>{q.priority}</span>
                  </div>
                  <textarea className="field text-sm" rows={2} maxLength={300} aria-label={`Question about ${q.name}`} value={qText(q)} onChange={e => setQEdits({ ...qEdits, [q.key]: e.target.value })} />
                  <span className="block text-sm text-amber-800 dark:text-amber-300">Affects {q.impact}</span>
                </li>)}</ol>
              </div>
              <div className="space-y-3">
                <div className="flex gap-2">{['Email', 'Chat'].map((n, i) => <button key={n} aria-pressed={chat === !!i} className={`btn ${chat === !!i ? 'primary' : ''}`} onClick={() => setChat(!!i)}>{n}</button>)}</div>
                <div className={`whitespace-pre-wrap p-5 text-slate-900 ${chat ? 'rounded-xl rounded-br-none bg-emerald-50' : 'rounded-lg border-2 bg-white'}`}>{chosen.length ? message : 'No questions selected.'}</div>
                <div className="flex gap-2">
                  <button className="btn primary flex-1" disabled={!chosen.length} onClick={() => copy(message)}>Copy message</button>
                  <button className="btn" onClick={download}>Download .md</button>
                </div>
              </div>
            </div> : <div className="space-y-3"><p>Everything is confirmed.</p><button className="btn" onClick={download}>Download .md</button></div>)}

            {step === 4 && <>
              <textarea className="field" rows={5} maxLength={3000} aria-label="Client reply" aria-describedby="status" value={reply} onChange={e => setReply(e.target.value)} placeholder="Paste the client’s answer" />
              <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={update}>Update my brief</button><button className="btn" onClick={() => setReply(SAMPLE_REPLY)}>Use example reply</button></div>
              {changes && changes.length > 0 && (<ul className="space-y-2">{changes.map(c => <li key={c.name} className={`rise rounded-lg border-l-4 p-3 ${KIND[c.to as Label].box}`}><b>{c.name}</b>: {c.from} → {c.to}<span className="block text-sm">“{c.quote}”</span></li>)}</ul> )}
            </>}

            </div></div>}

            <p id="status" role="status" className="font-bold text-amber-800 dark:text-amber-300">{note}</p>
            {step > 0 && <div className="flex justify-between">
              <button className="btn" onClick={() => go(step - 1)}>← Back</button>
              {step < 4 && <button className="btn primary" onClick={() => go(step + 1)}>Next: {STEPS[step + 1][1]} →</button>}
            </div>}
          </section>
          <AccuracyPanel />
          <p className="text-center text-sm opacity-60">Draft for your review, not a contract. Your text stays in this browser.</p>
        </main>
      </div>
    </div>
  )
}
