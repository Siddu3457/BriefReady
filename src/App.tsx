import { useState } from 'react'
import { DECISIONS, SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { analyze, type Finding, type Label } from './engine/ruleEngine'
import { applyReply, type Change } from './engine/replyLoop'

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

export default function App() {
  const [step, setStep] = useState(0)
  const [dark, setDark] = useState(false)
  const [input, setInput] = useState('')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Finding[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [ticks, setTicks] = useState<Record<string, boolean>>({})
  const [chat, setChat] = useState(false)
  const [reply, setReply] = useState('')
  const [changes, setChanges] = useState<Change[] | null>(null)
  const [pick, setPick] = useState('pages')
  const [note, setNote] = useState('')

  const value = (f: Finding) => edits[f.key] ?? (f.label === 'confirmed' ? f.quote : 'To be confirmed')
  const open = DECISIONS.filter(d => found.find(f => f.key === d.key)?.label !== 'confirmed').slice(0, 8)
  const list = open.map((d, i) => `${i + 1}. ${d.question}`).join('\n')
  const message = chat ? `Hi! A few quick questions\n\n${list}` : `Subject: A few details before I start\n\nHello,\n\nCould you confirm these points?\n\n${list}\n\nThank you.`
  const deliverables = found.filter(f => f.label === 'confirmed' && ['deliverable', 'pages', 'features', 'mobile', 'accessibility', 'maintenance'].includes(f.key))

  const go = (i: number) => { setStep(i); setNote('') }
  function run() {
    if (!input.trim()) return setNote('Paste a message first, or choose an example.')
    setText(input); setFound(analyze(input)); setEdits({}); setTicks({}); setChanges(null); setReply(''); go(1)
  }
  async function copy(s: string) {
    try { await navigator.clipboard.writeText(s); setNote('Copied!') } catch { setNote('Copy failed. Select the text and copy it.') }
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
    setFound(result.findings); setChanges(result.changes); setNote('')
  }
  function highlighted() {
    const quotes = found.filter(f => f.quote && !f.fromReply).map(f => f.quote.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    if (!quotes.length) return text
    return text.split(new RegExp(`(${quotes.join('|')})`)).map((p, i) => i % 2 ? <mark key={i} className="rounded-md bg-yellow-300 px-1 text-slate-900">{p}</mark> : p)
  }

  const clientMessage = () => (
              <div className="sticky top-0 z-10 bg-white py-2 dark:bg-slate-900">
                <h3 className="mb-1 text-sm font-semibold">Client’s message</h3>
                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-4 text-lg leading-relaxed text-white dark:bg-slate-800">{highlighted()}</p>
                {changes && reply && <p className="mt-2 max-h-24 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-sm"><b>Client’s reply: </b>{reply}</p>}
              </div>
  )

  return (
    <div className={dark ? 'dark' : ''}>
      <div className="min-h-screen bg-[#f6f5f1] pb-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="border-b-2 border-amber-600 bg-[#0c1729] px-4 pt-5 pb-28 text-white">
          <div className="mx-auto max-w-5xl">
            <div className="flex items-center justify-between">
              <b className="text-xl">BriefReady</b>
              <button className="btn border-white/50" onClick={() => setDark(!dark)}>{dark ? 'Light' : 'Dark'}</button>
            </div>
            <h1 className="mt-10 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">Clear briefs, before the work begins.</h1>
            <p className="mt-4 max-w-xl text-lg">Paste their message. See what is decided, what is vague and what to ask next.</p>
          </div>
        </header>

        <main className="mx-auto -mt-16 max-w-5xl space-y-5 px-4">
          <nav aria-label="Steps" className="card grid grid-cols-5 gap-1 !p-2">
            {STEPS.map(([icon, name], i) => (
              <button key={name} disabled={i > 0 && !text} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}
                className={`cursor-pointer rounded-lg py-3 text-sm font-bold disabled:opacity-35 ${step === i ? 'primary' : ''}`}>
                <span className="block text-xs tracking-widest opacity-60">{icon}</span>{name}
              </button>
            ))}
          </nav>

          <section key={step} className="card rise space-y-5">
            <div><h2 className="text-2xl font-semibold sm:text-3xl">{STEPS[step][2]}</h2><p className="mt-1 opacity-70">{STEPS[step][3]}</p></div>

            {step === 0 && <>
              <textarea className="field text-lg" rows={6} maxLength={3000} aria-label="Client message" value={input} onChange={e => setInput(e.target.value)} placeholder="Example: Build a modern website quickly." />
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold">Try:</span>
                {Object.entries(SAMPLES).map(([n, s]) => <button key={n} className="btn text-sm" onClick={() => setInput(s)}>{n}</button>)}
                <span className="ml-auto text-sm opacity-60">{input.length} / 3000</span>
              </div>
              <button className="btn primary w-full !py-4 text-lg" onClick={run}>Check this request →</button>
            </>}

            {step === 1 && <>
              {clientMessage()}
              <div className="grid grid-cols-3 gap-3">{LABELS.map(l => <div key={l} className={`rounded-lg bg-linear-to-br p-4 text-white ${KIND[l].num}`}><b className="block text-4xl">{found.filter(f => f.label === l).length}</b>{KIND[l].title}</div>)}</div>
              {LABELS.map(l => <div key={l}>
                <h3 className="mb-2 font-bold">{KIND[l].title}</h3>
                <ul className="grid gap-3 sm:grid-cols-3">{found.filter(f => f.label === l).map(f => <li key={f.key} className={`rounded-lg border-l-4 p-3 ${KIND[l].box}`}><b>{f.name}</b><span className="block text-sm opacity-75">{f.quote ? `“${f.quote}”` : 'Not mentioned'}</span></li>)}</ul>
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
              {clientMessage()}
              <div className="rounded-lg bg-emerald-50 p-4 dark:bg-emerald-950">
                <h3 className="mb-2 font-bold">Deliverables checklist</h3><p className="mb-2 text-sm opacity-70">What the client asked for. Tick each item once you have delivered it.</p>
                {deliverables.length ? deliverables.map(f => <label key={f.key} className="flex gap-2"><input type="checkbox" checked={!!ticks[f.key]} onChange={e => setTicks({ ...ticks, [f.key]: e.target.checked })} />{f.name}: {f.quote}</label>) : <p>Nothing confirmed yet.</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">{found.map(f => <label key={f.key} className="font-bold">{f.name}<input className={`field mt-1 ${value(f) === 'To be confirmed' ? 'opacity-60' : ''}`} value={value(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} /></label>)}</div>
              <button className="btn" onClick={() => copy(found.map(f => `${f.name}: ${value(f)}`).join('\n') + '\n\nDraft for your review, not a contract.')}>Copy brief</button>
            </>}

            {step === 3 && (open.length ? <div className="grid gap-5 md:grid-cols-2">
              <ol className="space-y-2">{open.map((d, i) => <li key={d.key} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><b>{i + 1}. {d.question}</b><span className="block text-sm text-amber-700">Affects {d.impact?.toLowerCase()}</span></li>)}</ol>
              <div className="space-y-3">
                <div className="flex gap-2">{['Email', 'Chat'].map((n, i) => <button key={n} aria-pressed={chat === !!i} className={`btn ${chat === !!i ? 'primary' : ''}`} onClick={() => setChat(!!i)}>{n}</button>)}</div>
                <div className={`whitespace-pre-wrap p-5 text-slate-900 ${chat ? 'rounded-xl rounded-br-none bg-emerald-50' : 'rounded-lg border-2 bg-white'}`}>{message}</div>
                <button className="btn primary w-full" onClick={() => copy(message)}>Copy message</button>
              </div>
            </div> : <p>Everything is confirmed.</p>)}

            {step === 4 && <>
              <textarea className="field" rows={5} maxLength={3000} aria-label="Client reply" value={reply} onChange={e => setReply(e.target.value)} placeholder="Paste the client’s answer" />
              <div className="flex flex-wrap gap-2"><button className="btn primary" onClick={update}>Update my brief</button><button className="btn" onClick={() => setReply(SAMPLE_REPLY)}>Use example reply</button></div>
              {changes && (changes.length ? <ul className="space-y-2">{changes.map(c => <li key={c.name} className={`rise rounded-lg border-l-4 p-3 ${KIND[c.to as Label].box}`}><b>{c.name}</b>: {c.from} → {c.to}<span className="block text-sm">“{c.quote}”</span></li>)}</ul> : <p>This reply did not answer any open item.</p>)}
            </>}

            <p role="status" className="font-bold text-amber-700">{note}</p>
            {step > 0 && <div className="flex justify-between">
              <button className="btn" onClick={() => go(step - 1)}>← Back</button>
              {step < 4 && <button className="btn primary" onClick={() => go(step + 1)}>Next: {STEPS[step + 1][1]} →</button>}
            </div>}
          </section>
          <p className="text-center text-sm opacity-60">Draft for your review, not a contract. Your text stays in this browser.</p>
        </main>
      </div>
    </div>
  )
}
