import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { DECISIONS, SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { analyze, type Finding, type Label } from './engine/ruleEngine'
import { applyReply, type Change } from './engine/replyLoop'
import { rankQuestions, formatMessage, type Priority } from './engine/questions'
import { toMarkdown } from './engine/exportMarkdown'
import AccuracyPanel from './components/AccuracyPanel'
import { mergeChecklist, MAX_ITEMS, type Item } from './engine/checklist'
import { CountUp, Meter } from './components/Meter'
import { IconArrowLeft, IconArrowRight, IconAsk, IconBrief, IconCheck, IconCopy, IconDownload, IconEye, IconMoon, IconPaste, IconPlus, IconShield, IconSpark, IconSun, IconUpdate, IconX } from './components/Icons'

const BADGE: Record<Priority, string> = {
  High: 'bg-rose-800 text-white',
  Medium: 'bg-amber-700 text-white',
  Low: 'bg-slate-600 text-white',
}

const STEPS = [
  { Icon: IconPaste, name: 'Paste', title: 'Paste the client’s message', sub: 'Copy it from WhatsApp, email or anywhere. Or try an example.' },
  { Icon: IconCheck, name: 'Check', title: 'What did the client really say?', sub: 'Green is decided. Yellow is too vague. Red was never mentioned.' },
  { Icon: IconBrief, name: 'Brief', title: 'Your project brief', sub: 'Only the client’s own words are filled in. Type over anything to change it.' },
  { Icon: IconAsk, name: 'Ask', title: 'Ask what is still open', sub: 'Pick email or chat, copy the message and send it.' },
  { Icon: IconUpdate, name: 'Update', title: 'Got a reply?', sub: 'Paste it here and watch the open items get filled.' },
]
const KIND: Record<Label, { title: string; word: string; symbol: string; box: string; num: string; chip: string }> = {
  confirmed: { title: '✓ Confirmed', word: 'Confirmed', symbol: '✓', box: 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950', num: 'from-emerald-700 to-emerald-900', chip: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100' },
  unclear: { title: '? Unclear', word: 'Unclear', symbol: '?', box: 'border-amber-500 bg-amber-50 dark:bg-amber-950', num: 'from-amber-700 to-amber-800', chip: 'bg-amber-100 text-amber-900 dark:bg-amber-900 dark:text-amber-100' },
  missing: { title: '✕ Missing', word: 'Missing', symbol: '✕', box: 'border-rose-500 bg-rose-50 dark:bg-rose-950', num: 'from-rose-700 to-rose-900', chip: 'bg-rose-100 text-rose-900 dark:bg-rose-900 dark:text-rose-100' },
}
const LABELS = ['confirmed', 'unclear', 'missing'] as const
const MARK: Record<Label, string> = { confirmed: 'bg-emerald-300 text-slate-900 underline decoration-solid decoration-emerald-900', unclear: 'bg-amber-300 text-slate-900 underline decoration-dotted decoration-2 decoration-amber-900', missing: '' }

const DECISION_KEYS = DECISIONS.map(d => d.key)
const confirmedCount = (list: Finding[]) => list.filter(f => f.label === 'confirmed' && DECISION_KEYS.includes(f.key)).length

// Marks every cited phrase in the text. Each mark lists the findings it proves (data-keys), so a finding can find its proof.
function renderHighlights(text: string, found: Finding[]) {
  const info = new Map<string, { label: Label; names: string[]; keys: string[] }>()
  for (const f of found) {
    if (f.fromReply) continue
    for (const q of [f.quote, ...(f.also ?? [])]) {
      if (!q) continue
      const prev = info.get(q)
      info.set(q, { label: prev?.label === 'confirmed' ? 'confirmed' : f.label, names: [...(prev?.names ?? []), f.name], keys: [...(prev?.keys ?? []), f.key] })
    }
  }
  // Longest phrases first, so a short phrase never splits a longer one
  const quotes = [...info.keys()].sort((a, b) => b.length - a.length).map(q => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!quotes.length) return text
  return text.split(new RegExp(`(${quotes.join('|')})`)).map((p, i) => {
    const k = i % 2 ? info.get(p) : undefined
    return k ? <mark key={i} data-keys={k.keys.join(' ')} title={`${k.names.join(', ')}: ${KIND[k.label].word}`} className={`rounded-md px-1 ${MARK[k.label]}`}>{p}</mark> : p
  })
}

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

  // The brief box shows the client's words, or stays empty with a "To be confirmed" placeholder that vanishes as you type.
  const shownField = (f: Finding) => edits[f.key] ?? (f.label === 'confirmed' ? f.quote : '')
  const value = (f: Finding) => shownField(f).trim() || 'To be confirmed'
  const ranked = rankQuestions(found)
  // Live preview while typing on the first step. useDeferredValue keeps typing smooth on long pastes.
  const typed = useDeferredValue(input)
  const live = useMemo(() => (typed.trim() ? analyze(typed) : []), [typed])
  const liveShown = live.filter(f => !(f.key === 'style' && f.label === 'missing'))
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
  // Click a finding: scroll its phrase into view in the client's message and make it pulse.
  const messageBox = useRef<HTMLParagraphElement>(null)
  function showProof(f: Finding) {
    const mark = messageBox.current?.querySelector<HTMLElement>(`mark[data-keys~="${f.key}"]`)
    if (!mark) return setNote(f.fromReply ? `${f.name} was answered in the client’s reply.` : `${f.name} has no phrase in the message.`)
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    mark.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
    mark.classList.remove('flash'); void mark.offsetWidth; mark.classList.add('flash')
    setTimeout(() => mark.classList.remove('flash'), 1600)
    setNote(`Showing “${f.quote}” in the client’s message.`)
  }

  const clientMessage = () => (
    <div className="space-y-4 lg:sticky lg:top-6">
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><Meter id="brief" done={confirmedCount(found)} total={DECISION_KEYS.length} /></div>
      <div>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><IconPaste className="size-4" />Client’s message</h3>
      <p ref={messageBox} className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-linear-to-br from-slate-900 to-[#14233d] p-5 text-lg leading-relaxed text-white shadow-inner lg:max-h-[65vh] dark:from-slate-800 dark:to-slate-900">{renderHighlights(text, found)}</p>
      <p className="mt-3 flex flex-wrap gap-3 text-xs">
        <span><mark className={`rounded px-1 ${MARK.confirmed}`}>Confirmed</mark> clearly stated</span>
        <span><mark className={`rounded px-1 ${MARK.unclear}`}>Unclear</mark> vague or hedged</span>
      </p>
      </div>
      {changes && reply && <p className="rise max-h-28 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-600"><b>Client’s reply: </b>{reply}</p>}
    </div>
  )

  const chip = (l: Label) => <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${KIND[l].chip}`}><span aria-hidden="true">{KIND[l].symbol}</span>{KIND[l].word}</span>

  return (
    <div className={dark ? 'dark' : ''}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-4 py-2 font-bold text-slate-900 focus:not-sr-only focus:absolute focus:left-2 focus:top-2">Skip to main content</a>
      <div className="min-h-screen bg-[#f6f5f1] pb-16 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="relative overflow-hidden border-b-2 border-amber-600 bg-linear-to-br from-[#0a1324] via-[#0f1f3a] to-[#1b3358] pt-5 pb-32 text-white">
          <div aria-hidden="true" className="glow pointer-events-none absolute -top-24 -left-16 size-96 rounded-full bg-amber-500" />
          <div aria-hidden="true" className="glow pointer-events-none absolute -right-20 top-10 size-96 rounded-full bg-sky-500" />
          <div className="wrap relative">
            <div className="flex items-center justify-between">
              <b className="flex items-center gap-2 text-xl"><span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-amber-500 text-slate-900"><IconBrief /></span>BriefReady</b>
              <button className="btn group border-white/40 text-white" aria-pressed={dark} onClick={() => setDark(!dark)}>
                {dark ? <IconSun className="icon-pop size-4" /> : <IconMoon className="icon-pop size-4" />}{dark ? 'Light' : 'Dark'}
              </button>
            </div>
            <div className="mt-10 grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <h1 className="text-4xl font-semibold leading-tight sm:text-5xl xl:text-6xl">Clear briefs, before the work begins.</h1>
                <p className="mt-5 max-w-xl text-lg text-slate-200">Paste their message. See what is decided, what is vague and what to ask next, with the client’s own words as proof.</p>
                <ul className="mt-6 flex flex-wrap gap-2 text-sm">
                  {[[IconShield, 'Runs in your browser'], [IconCheck, 'Every point quoted'], [IconSpark, 'No guessing']].map(([I, t]) => {
                    const Ic = I as typeof IconShield
                    return <li key={t as string} className="flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5"><Ic className="size-4 text-amber-300" />{t as string}</li>
                  })}
                </ul>
              </div>
              <div aria-hidden="true" className="relative hidden lg:block">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-5 shadow-2xl backdrop-blur">
                  <p className="mb-3 font-mono text-sm text-slate-200">“Build a modern website quickly.”</p>
                  <div className="space-y-2">
                    <div className="float flex items-center justify-between rounded-xl bg-white px-4 py-3 text-slate-900"><span><b>Deliverable</b> · “website”</span>{chip('confirmed')}</div>
                    <div className="float-2 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-slate-900"><span><b>Style</b> · “modern”</span>{chip('unclear')}</div>
                    <div className="float-3 flex items-center justify-between rounded-xl bg-white px-4 py-3 text-slate-900"><span><b>Pages</b> · not mentioned</span>{chip('missing')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main id="main" className="wrap -mt-20 space-y-6">
          <nav aria-label="Steps" className="card relative !p-2">
            <div className="grid grid-cols-5 gap-1">
              {STEPS.map(({ Icon, name }, i) => (
                <button key={name} disabled={i > 0 && !text} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}
                  className={`nav-step group flex cursor-pointer flex-col items-center gap-1 rounded-xl py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-35 sm:flex-row sm:justify-center sm:gap-2 ${step === i ? 'primary' : i < step ? 'text-emerald-800 dark:text-emerald-300' : ''}`}>
                  <Icon className="icon-pop size-5" />{name}
                </button>
              ))}
            </div>
            <div aria-hidden="true" className="mx-2 mt-2 h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div className="progress-fill h-full rounded-full bg-linear-to-r from-amber-500 to-amber-600" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
            </div>
          </nav>

          <section key={step} className="card rise space-y-6">
            <div><h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">{STEPS[step].title}</h2><p className="mt-1 opacity-80">{STEPS[step].sub}</p></div>

            {step === 0 && <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <textarea className="field min-h-56 text-lg" rows={8} maxLength={3000} aria-label="Client message" aria-describedby="status" value={input} onChange={e => setInput(e.target.value)} placeholder="Example: Build a modern website quickly." />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">Try:</span>
                  {Object.entries(SAMPLES).map(([n, s]) => <button key={n} className="btn text-sm" onClick={() => setInput(s)}>{n}</button>)}
                  <span className="ml-auto text-sm opacity-80">{input.length} / 3000</span>
                </div>
                <button className="btn primary group w-full !py-4 text-lg" onClick={run}>Check this request <IconArrowRight className="icon-slide size-5" /></button>
              </div>
              {live.length ? <aside aria-label="Live preview" className="space-y-4 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60">
                <h3 className="flex items-center gap-2 font-bold"><span aria-hidden="true" className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-emerald-600" /></span>Live preview</h3>
                <Meter id="live" done={confirmedCount(live)} total={DECISION_KEYS.length} />
                <div className="flex flex-wrap gap-2">{LABELS.map(l => <span key={l} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold ${KIND[l].chip}`}><span aria-hidden="true">{KIND[l].symbol}</span><CountUp id={`live-${l}`} value={liveShown.filter(f => f.label === l).length} /> {KIND[l].word}</span>)}</div>
                <p className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-slate-900 p-3 text-sm leading-relaxed text-white dark:bg-slate-950">{renderHighlights(typed, live)}</p>
                <p className="text-sm">Press <b>Check this request</b> for the full review, brief and questions.</p>
              </aside> : <aside className="space-y-3 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60">
                <h3 className="font-bold">What you’ll get</h3>
                <ul className="stagger space-y-3 text-sm">
                  {LABELS.map(l => <li key={l} className={`tile border-l-4 p-3 ${KIND[l].box}`}>{chip(l)}<span className="mt-1 block">{l === 'confirmed' ? 'Stated clearly, with the exact words as proof.' : l === 'unclear' ? 'Mentioned, but too vague to build from.' : 'Never mentioned. You will need to ask.'}</span></li>)}
                </ul>
                <p className="flex items-start gap-2 text-sm"><IconShield className="mt-0.5 size-4 shrink-0" />Your text stays in this browser. Nothing is sent or stored.</p>
              </aside>}
            </div>}

            {step > 0 && <div className="grid items-start gap-6 lg:grid-cols-12"><aside className="lg:col-span-5 xl:col-span-4">{clientMessage()}</aside><div className="space-y-6 lg:col-span-7 xl:col-span-8">

            {step === 1 && <>
              <div className="grid grid-cols-3 gap-3">{LABELS.map(l => <div key={l} className={`lift rounded-xl bg-linear-to-br p-4 text-white shadow-sm ${KIND[l].num}`}><b className="block text-4xl tabular-nums"><CountUp id={`count-${l}`} value={shown.filter(f => f.label === l).length} /></b>{KIND[l].title}</div>)}</div>
              {LABELS.filter(l => shown.some(f => f.label === l)).map(l => <div key={l}>
                <h3 className="mb-2 font-bold">{KIND[l].title}{l !== 'missing' && <span className="ml-2 text-sm font-normal">click one to see the proof</span>}{l === 'missing' && <span className="ml-2 text-sm font-normal">not mentioned in the request</span>}</h3>
                {l === 'missing'
                  ? <ul className="stagger flex flex-wrap gap-2">{shown.filter(f => f.label === l).map(f => <li key={f.key} className={`tile border px-3 py-1.5 text-sm font-semibold ${KIND[l].box}`}>{f.name}</li>)}</ul>
                  : <ul className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.filter(f => f.label === l).map(f => <li key={f.key}>
                      <button type="button" onClick={() => showProof(f)} className={`tile group block h-full w-full cursor-pointer border-l-4 p-3 text-left ${KIND[l].box}`}>
                        <span className="flex items-center justify-between gap-2"><b>{f.name}</b><span className="flex items-center gap-1 text-xs font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><IconEye className="size-4" />Show in message</span></span>
                        <span className="block text-sm opacity-80">{[f.quote, ...(f.also ?? [])].map(q => `“${q}”`).join(', ')}</span>
                      </button>
                    </li>)}</ul>}
              </div>)}
              <details className="rounded-xl border-2 border-dashed border-slate-300 p-4 dark:border-slate-600">
                <summary className="cursor-pointer font-bold">Did we miss something?</summary>
                <p className="my-2 text-sm">Highlight words in the client’s message, choose what they answer, then confirm.</p>
                <div className="flex flex-wrap gap-2">
                  <select className="btn dark:bg-slate-900" aria-label="What the words answer" value={pick} onChange={e => setPick(e.target.value)}>{found.map(f => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
                  <button className="btn" onClick={promote}>Confirm selection</button>
                </div>
              </details>
            </>}

            {step === 2 && <>
              <div className="rounded-2xl bg-emerald-50 p-5 text-slate-900 dark:bg-emerald-950 dark:text-slate-100">
                <h3 className="mb-1 font-bold">Deliverables checklist</h3>
                <p className="mb-3 text-sm">Built from what the client confirmed. Edit, tick, remove or add your own items.</p>
                {items.length ? <ul className="stagger space-y-2">{items.map(i => <li key={i.id} className="flex items-center gap-2">
                  <input type="checkbox" aria-label={`Done: ${i.text}`} checked={i.done} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, done: e.target.checked } : x))} />
                  <input className={`field !p-2 text-sm ${i.done ? 'line-through opacity-60' : ''}`} aria-label="Checklist item" maxLength={200} value={i.text} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, text: e.target.value } : x))} />
                  <button className="btn group !px-3 hover:!border-rose-700 hover:text-rose-800 dark:hover:text-rose-300" aria-label={`Remove: ${i.text}`} onClick={() => removeItem(i)}><IconX className="icon-spin size-4" /></button>
                </li>)}</ul> : <p className="text-sm font-bold">Nothing confirmed yet. Add your own items below.</p>}
                <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); addItem() }}>
                  <input className="field !p-2 text-sm" aria-label="New checklist item" maxLength={200} placeholder="Add an item" value={draft} onChange={e => setDraft(e.target.value)} />
                  <button className="btn group" type="submit"><IconPlus className="icon-pop size-4" />Add</button>
                </form>
                {openNames.length > 0 && <p className="mt-3 text-sm"><b>To be confirmed:</b> {openNames.join(', ')}</p>}
              </div>
              <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{found.map(f => {
                const open = !shownField(f).trim()
                return <label key={f.key} className="block font-bold">
                  <span className="flex items-center justify-between gap-2">{f.name}{chip(f.label)}</span>
                  <input className={`field mt-1 ${open ? 'border-dashed' : ''}`} placeholder="To be confirmed" value={shownField(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} />
                </label>
              })}</div>
              <div className="flex flex-wrap gap-2">
                <button className="btn group" onClick={() => copy(toMarkdown(exportData()))}><IconCopy className="icon-pop size-4" />Copy brief</button>
                <button className="btn group" onClick={download}><IconDownload className="icon-pop size-4" />Download .md</button>
              </div>
            </>}

            {step === 3 && (ranked.length ? <div className="grid items-start gap-6 xl:grid-cols-2">
              <div>
                <p className="mb-2 text-sm">Ranked by how much each answer changes scope, cost and timeline. Edit the wording, or untick a question to leave it out.</p>
                <ol className="stagger space-y-2">{ranked.map((q, i) => <li key={q.key} className={`tile bg-slate-50 p-3 dark:bg-slate-800 ${qOff[q.key] ? 'opacity-50' : ''}`}>
                  <div className="mb-1 flex items-center gap-2">
                    <input type="checkbox" id={`ask-${q.key}`} checked={!qOff[q.key]} onChange={e => setQOff({ ...qOff, [q.key]: !e.target.checked })} />
                    <label htmlFor={`ask-${q.key}`} className="cursor-pointer font-bold">{i + 1}. {q.name}</label>
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ${BADGE[q.priority]}`}>{q.priority}</span>
                  </div>
                  <textarea className="field text-sm" rows={2} maxLength={300} aria-label={`Question about ${q.name}`} value={qText(q)} onChange={e => setQEdits({ ...qEdits, [q.key]: e.target.value })} />
                  <span className="block text-sm text-amber-800 dark:text-amber-300">Affects {q.impact}</span>
                </li>)}</ol>
              </div>
              <div className="space-y-3 xl:sticky xl:top-6">
                <div className="flex gap-2">{['Email', 'Chat'].map((n, i) => <button key={n} aria-pressed={chat === !!i} className={`btn ${chat === !!i ? 'primary' : ''}`} onClick={() => setChat(!!i)}>{n}</button>)}</div>
                <div key={chat ? 'chat' : 'email'} className={`rise whitespace-pre-wrap p-5 text-slate-900 shadow-sm ${chat ? 'rounded-2xl rounded-br-none bg-emerald-50' : 'rounded-xl border-2 border-slate-300 bg-white'}`}>{chosen.length ? message : 'No questions selected.'}</div>
                <div className="flex gap-2">
                  <button className="btn primary group flex-1" disabled={!chosen.length} onClick={() => copy(message)}><IconCopy className="icon-pop size-4" />Copy message</button>
                  <button className="btn group" onClick={download}><IconDownload className="icon-pop size-4" />Download .md</button>
                </div>
              </div>
            </div> : <div className="space-y-3"><p>Everything is confirmed.</p><button className="btn group" onClick={download}><IconDownload className="icon-pop size-4" />Download .md</button></div>)}

            {step === 4 && <>
              <textarea className="field" rows={6} maxLength={3000} aria-label="Client reply" aria-describedby="status" value={reply} onChange={e => setReply(e.target.value)} placeholder="Paste the client’s answer" />
              <div className="flex flex-wrap gap-2"><button className="btn primary group" onClick={update}><IconUpdate className="icon-pop size-4" />Update my brief</button><button className="btn" onClick={() => setReply(SAMPLE_REPLY)}>Use example reply</button></div>
              {changes && changes.length > 0 && (<ul className="stagger space-y-2">{changes.map(c => <li key={c.name} className={`tile border-l-4 p-3 ${KIND[c.to as Label].box}`}><b>{c.name}</b>: {c.from} → {c.to}<span className="block text-sm">“{c.quote}”</span></li>)}</ul>)}
            </>}

            </div></div>}

            <p id="status" role="status" className="font-bold text-amber-800 dark:text-amber-300">{note}</p>
            {step > 0 && <div className="flex justify-between">
              <button className="btn group" onClick={() => go(step - 1)}><IconArrowLeft className="icon-slide-back size-4" />Back</button>
              {step < 4 && <button className="btn primary group" onClick={() => go(step + 1)}>Next: {STEPS[step + 1].name}<IconArrowRight className="icon-slide size-4" /></button>}
            </div>}
          </section>
          <AccuracyPanel />
          <p className="text-center text-sm opacity-80">Draft for your review, not a contract. Your text stays in this browser.</p>
        </main>
      </div>
    </div>
  )
}
