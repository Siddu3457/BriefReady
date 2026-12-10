import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { DECISIONS, SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { analyze, type Finding, type Label } from './engine/ruleEngine'
import { applyReply, type Change } from './engine/replyLoop'
import { rankQuestions, formatMessage, type Priority } from './engine/questions'
import { toMarkdown, type ExportData } from './engine/exportMarkdown'
import AccuracyPanel from './components/AccuracyPanel'
import Confetti from './components/Confetti'
import PrintBrief from './components/PrintBrief'
import { mergeChecklist, MAX_ITEMS, type Item } from './engine/checklist'
import { clientWords, fieldSource } from './engine/briefFields'
import { useCountUp } from './components/Meter'
import { IconArrowLeft, IconArrowRight, IconCheck, IconCopy, IconDownload, IconEye, IconMoon, IconPlus, IconPrint, IconSun, IconX, Logo } from './components/Icons'

const STEPS = [
  { name: 'Paste', title: 'Paste the client’s message', sub: 'From WhatsApp, email or anywhere. It stays in your browser.' },
  { name: 'Review', title: 'What the client actually said', sub: 'Confirmed means stated clearly. Unclear means mentioned but vague. Missing means never mentioned.' },
  { name: 'Brief', title: 'Your brief', sub: 'Filled in only from the client’s own words. Type in any box to add what you know.' },
  { name: 'Ask', title: 'Questions to send the client', sub: 'Untick any you don’t need, edit the wording, then copy the message.' },
  { name: 'Reply', title: 'Did the client reply?', sub: 'Paste their answer and the brief fills itself in.' },
]
const NEXT = ['', 'Make the brief', 'Write the questions', 'Add the client’s reply', 'See the updated brief']

// One colour per meaning: green = confirmed, amber = unclear, rose = missing, sky = typed by you.
const KIND: Record<Label, { word: string; hint: string; symbol: string; dot: string; row: string; chip: string }> = {
  confirmed: {
    word: 'Confirmed', hint: 'stated clearly', symbol: '✓', dot: 'bg-emerald-600 dark:bg-emerald-400',
    row: 'border-emerald-600 bg-emerald-50 dark:border-emerald-400/50 dark:bg-emerald-400/[.07]',
    chip: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200',
  },
  unclear: {
    word: 'Unclear', hint: 'mentioned but vague', symbol: '?', dot: 'bg-amber-500 dark:bg-amber-400',
    row: 'border-amber-500 bg-amber-50 dark:border-amber-400/50 dark:bg-amber-400/[.07]',
    chip: 'bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200',
  },
  missing: {
    word: 'Missing', hint: 'never mentioned', symbol: '✕', dot: 'bg-rose-600 dark:bg-rose-400',
    row: 'border-rose-300 bg-rose-50 dark:border-rose-400/30 dark:bg-rose-400/[.07]',
    chip: 'bg-rose-100 text-rose-900 dark:bg-rose-400/15 dark:text-rose-200',
  },
}
const LABELS = ['confirmed', 'unclear', 'missing'] as const
const MARK: Record<Label, string> = {
  confirmed: 'bg-emerald-300 text-slate-900 underline decoration-solid decoration-emerald-900 dark:bg-emerald-400/25 dark:text-emerald-50 dark:decoration-emerald-300',
  unclear: 'bg-amber-300 text-slate-900 underline decoration-dotted decoration-2 decoration-amber-900 dark:bg-amber-400/25 dark:text-amber-50 dark:decoration-amber-300',
  missing: '',
}
// Priority shown as neutral dots, so it never competes with the status colours.
const DOTS: Record<Priority, string> = { High: '●●●', Medium: '●●○', Low: '●○○' }

const DECISION_KEYS = DECISIONS.map(d => d.key)
const confirmedCount = (list: Finding[]) => list.filter(f => f.label === 'confirmed' && DECISION_KEYS.includes(f.key)).length
const THEME_KEY = 'briefready-theme'
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SHORTCUT = IS_MAC ? '⌘ + Enter' : 'Ctrl + Enter'
const isSubmitKey = (e: KeyboardEvent) => e.key === 'Enter' && (e.ctrlKey || e.metaKey)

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

// Light or dark: the user's saved choice if there is one, otherwise the computer's setting.
function initialDark(): boolean {
  try { const saved = localStorage.getItem(THEME_KEY); if (saved) return saved === 'dark' } catch { /* storage blocked */ }
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

// "4 of 13 key decisions confirmed" with a thin bar: one line instead of a ring and three counters.
function Settled({ done, total }: { done: number; total: number }) {
  const n = useCountUp(done, 'settled')
  return (
    <div>
      <p className="text-sm"><b className="tabular-nums">{n}</b> of {total} key decisions confirmed</p>
      <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div className="progress-fill h-full rounded-full bg-emerald-600 dark:bg-emerald-400/80" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </div>
  )
}

export default function App() {
  const [step, setStep] = useState(0)
  const [dark, setDark] = useState(initialDark)
  const [input, setInput] = useState('')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Finding[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [items, setItems] = useState<Item[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [draft, setDraft] = useState('')
  const [chat, setChat] = useState(false)
  const [reply, setReply] = useState('')
  const [changes, setChanges] = useState<Change[] | null>(null)
  const [progress, setProgress] = useState<{ before: number; after: number } | null>(null)
  const [pick, setPick] = useState('pages')
  const [note, setNote] = useState('')
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [burst, setBurst] = useState(0)
  const [qEdits, setQEdits] = useState<Record<string, string>>({})
  const [qOff, setQOff] = useState<Record<string, boolean>>({})
  const [conflicts, setConflicts] = useState<{ key: string; name: string; yours: string; client: string }[]>([])
  const nextId = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  const messageBox = useRef<HTMLParagraphElement>(null)
  const lastCount = useRef(0)

  // Each step replaces the content on screen, so move focus to its heading; keyboard and screen-reader users land on the new step.
  useEffect(() => { if (first.current) { first.current = false; return } heading.current?.focus() }, [step])

  // Theme: apply to <html> (so the page edges match too), and keep following the computer until the user picks one.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const follow = (e: MediaQueryListEvent) => { try { if (localStorage.getItem(THEME_KEY)) return } catch { /* ignore */ } setDark(e.matches) }
    mq?.addEventListener('change', follow)
    return () => mq?.removeEventListener('change', follow)
  }, [])
  function toggleTheme() {
    const next = !dark
    setDark(next)
    try { localStorage.setItem(THEME_KEY, next ? 'dark' : 'light') } catch { /* storage blocked: still works for this visit */ }
  }

  // Success messages slide in as a toast; problems stay in the status line next to the buttons.
  function notify(text: string) { setToast({ id: Date.now(), text }) }
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t) }, [toast])

  // The brief box shows the client's words, or stays empty with a "To be confirmed" placeholder that vanishes as you type.
  // Anything the user types is theirs, never the client's: it is marked as theirs on screen and in every export.
  const shownField = (f: Finding) => edits[f.key] ?? clientWords(f)
  const src = (f: Finding) => fieldSource(f, edits[f.key])
  const byYou = (key: string) => { const f = found.find(x => x.key === key); return !!f && src(f).source === 'you' }
  function resetField(key: string) { setEdits(e => { const n = { ...e }; delete n[key]; return n }) }
  const ranked = rankQuestions(found)
  // Live counts while typing on the first step. useDeferredValue keeps typing smooth on long pastes.
  const typed = useDeferredValue(input)
  const live = useMemo(() => (typed.trim() ? analyze(typed) : []), [typed])
  const liveShown = live.filter(f => !(f.key === 'style' && f.label === 'missing'))
  const qText = (q: { key: string; text: string }) => qEdits[q.key] ?? q.text
  // A question whose field you filled in yourself starts unticked; you can still tick it to ask anyway.
  const isOff = (key: string) => qOff[key] ?? byYou(key)
  const asked = ranked.filter(q => !isOff(q.key))
  const message = formatMessage(asked.map(qText).filter(t => t.trim()), chat ? 'chat' : 'email')
  // Style is not one of the 13 decisions, so an absent style is not a gap worth showing
  const shown = found.filter(f => !(f.key === 'style' && f.label === 'missing'))
  const total = DECISION_KEYS.length
  const started = !!text

  // New Confirmed findings (after Review, a manual confirm or a client reply) join the checklist; the user's edits stay.
  useEffect(() => { setItems(prev => mergeChecklist(prev, found, removed)) }, [found, removed])

  // Celebrate once when the last key decision becomes Confirmed.
  useEffect(() => {
    const n = confirmedCount(found)
    if (text && n === total && lastCount.current < total) {
      setBurst(Date.now())
      notify('Every key decision is confirmed. Ready to quote!')
    }
    lastCount.current = n
  }, [found, text, total])

  const go = (i: number) => { setStep(i); setNote('') }
  function run() {
    if (!input.trim()) return setNote('Paste a message first, or choose an example.')
    lastCount.current = 0
    setText(input); setFound(analyze(input)); setEdits({}); setItems([]); setRemoved([]); setDraft(''); setQEdits({}); setQOff({}); setConflicts([]); setChanges(null); setProgress(null); setReply(''); go(1)
  }
  async function copy(s: string, what: string) {
    try { await navigator.clipboard.writeText(s); notify(`${what} copied`) } catch { setNote('Copy failed. Select the text and copy it.') }
  }
  const exportData = (): ExportData => ({
    original: text,
    fields: found.map(f => ({ name: f.name, ...src(f) })),
    checklist: items.filter(i => i.text.trim()).map(i => ({ text: i.text, done: i.done })),
    questions: asked.map(q => ({ text: qText(q), priority: q.priority })),
  })
  function download() {
    const url = URL.createObjectURL(new Blob([toMarkdown(exportData())], { type: 'text/markdown' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'project-brief.md'; a.click()
    URL.revokeObjectURL(url)
    notify('Downloaded project-brief.md')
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
    setNote('')
    notify('Marked as confirmed')
  }
  function update() {
    if (!reply.trim()) return setNote('Paste the client’s reply first.')
    const before = confirmedCount(found)
    const result = applyReply(found, reply)
    // Where you had typed your own text and the reply now gives the client's words, let the user choose.
    setConflicts(result.changes.filter(c => c.to === 'confirmed' && byYou(c.key)).map(c => ({ key: c.key, name: c.name, yours: (edits[c.key] ?? '').trim(), client: c.quote })))
    setFound(result.findings); setChanges(result.changes)
    setProgress({ before, after: confirmedCount(result.findings) })
    const n = result.changes.length
    if (n) { setNote(''); notify(`${n} open item${n === 1 ? '' : 's'} updated from the reply`) } else setNote('The reply did not answer any open item.')
  }
  // Click a finding: scroll its phrase into view in the client's message and make it pulse.
  function showProof(f: Finding) {
    const mark = messageBox.current?.querySelector<HTMLElement>(`mark[data-keys~="${f.key}"]`)
    if (!mark) return setNote(f.fromReply ? `${f.name} was answered in the client’s reply.` : `${f.name} has no phrase in the message.`)
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    mark.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
    mark.classList.remove('flash'); void mark.offsetWidth; mark.classList.add('flash')
    setTimeout(() => mark.classList.remove('flash'), 1600)
    setNote(`Showing “${f.quote}” in the client’s message.`)
  }

  const quotesOf = (f: Finding) => [f.quote, ...(f.also ?? [])].filter(Boolean).map(q => `“${q}”`).join(', ')
  const dot = (l: Label) => <span aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${KIND[l].dot}`} />
  const pill = (l: Label, body: string) => <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${KIND[l].chip}`}><span aria-hidden="true">{KIND[l].symbol}</span><span className="sr-only">{KIND[l].word}:</span>{body}</span>
  const saveRow = (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
      <span className="mr-1 text-sm font-semibold">Save or share:</span>
      <button className="btn group" onClick={() => copy(toMarkdown(exportData()), 'Brief')}><IconCopy className="icon-pop size-4" />Copy brief</button>
      <button className="btn group" onClick={download}><IconDownload className="icon-pop size-4" />Download</button>
      <button className="btn group" onClick={() => window.print()}><IconPrint className="icon-pop size-4" />Print / PDF</button>
    </div>
  )

  // Brief field: the client's words, or an empty "To be confirmed" box. Your own text gets a small ✎ and an undo.
  const field = (f: Finding) => {
    const s = src(f)
    const client = clientWords(f)
    return <div key={f.key}>
      <label htmlFor={`field-${f.key}`} className="flex items-center justify-between gap-2 text-sm font-semibold">
        {f.name}{s.source === 'you' && <span className="text-xs text-sky-800 dark:text-sky-300"><span aria-hidden="true">✎ </span>added by you</span>}
      </label>
      <input id={`field-${f.key}`} className={`field mt-1 ${s.source === 'open' ? 'border-dashed' : ''} ${s.source === 'you' ? '!border-sky-700 dark:!border-sky-400/70' : ''}`}
        placeholder="To be confirmed" value={shownField(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} />
      {s.source === 'you'
        ? <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
            <span>Not from the client{client && <> · client said “{client}”</>}</span>
            <button type="button" className="cursor-pointer font-semibold text-sky-800 underline underline-offset-2 hover:no-underline dark:text-sky-300" onClick={() => resetField(f.key)}>{client ? 'Use the client’s words' : 'Clear'}</button>
          </p>
        : f.label === 'unclear' && <p className="mt-1 text-xs">Client said {quotesOf(f)}, which is too vague to use</p>}
    </div>
  }

  return (
    <>
      <div className="print:hidden">
        <a href="#main" className="sr-only z-50 rounded bg-white px-4 py-2 font-bold text-slate-900 focus:not-sr-only focus:absolute focus:left-2 focus:top-2">Skip to main content</a>
        <div className="min-h-screen bg-[#f6f5f1] pb-12 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          {/* Header: a short welcome before the first check, then a slim bar so the work stays near the top */}
          <header className={`relative overflow-hidden bg-linear-to-br from-[#0a1324] via-[#0f1f3a] to-[#1b3358] text-white dark:from-[#050a16] dark:via-[#0a1428] dark:to-[#12233d] ${started ? 'pt-4 pb-16' : 'pt-5 pb-24'}`}>
            <div aria-hidden="true" className="glow pointer-events-none absolute -top-24 -left-16 size-96 rounded-full bg-amber-500" />
            <div className="wrap relative">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xl font-bold"><Logo className="size-8" />BriefReady</span>
                <button className="btn group border-white/40 text-white" aria-pressed={dark} onClick={toggleTheme}>
                  {dark ? <IconSun className="icon-pop size-4" /> : <IconMoon className="icon-pop size-4" />}{dark ? 'Light' : 'Dark'}
                </button>
              </div>
              {started
                ? <h1 className="sr-only">BriefReady: clear briefs before the work begins</h1>
                : <div className="mt-8 max-w-2xl">
                    <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Clear briefs, before the work begins.</h1>
                    <p className="mt-3 text-lg text-slate-200">Paste a client’s message. See what they decided, what is vague, and what to ask next.</p>
                  </div>}
            </div>
          </header>

          <main id="main" className={`wrap relative z-10 space-y-6 ${started ? '-mt-12' : '-mt-14'}`}>
            <nav aria-label="Steps" className="card !p-2">
              <ol className="grid grid-cols-5 gap-1">
                {STEPS.map(({ name }, i) => {
                  const done = started && i < step
                  return <li key={name}>
                    <button disabled={i > 0 && !started} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}
                      className={`nav-step flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 sm:flex-row sm:justify-center sm:gap-2 ${step === i ? 'primary' : ''}`}>
                      <span aria-hidden="true" className={`grid size-6 place-items-center rounded-full text-xs font-bold ${step === i ? 'bg-white/20' : done ? 'bg-emerald-700 text-white dark:bg-emerald-400/80 dark:text-slate-900' : 'bg-slate-200 dark:bg-slate-700'}`}>{done ? '✓' : i + 1}</span>
                      {name}
                    </button>
                  </li>
                })}
              </ol>
            </nav>

            <section key={step} className="card rise space-y-6">
              <div><h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">{STEPS[step].title}</h2><p className="mt-1 max-w-3xl opacity-80">{STEPS[step].sub}</p></div>

              {/* 1. Paste */}
              {step === 0 && <div className="mx-auto max-w-3xl space-y-4">
                <textarea className="field min-h-48 text-lg" rows={7} maxLength={3000} aria-label="Client message" aria-describedby="status" aria-keyshortcuts="Control+Enter Meta+Enter"
                  value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); run() } }} placeholder="Example: Build a modern website quickly." />
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>Or try an example:</span>
                  {Object.entries(SAMPLES).map(([n, s]) => <button key={n} className="btn !px-3 !py-1.5 text-sm" onClick={() => setInput(s)}>{n}</button>)}
                  <span className="ml-auto opacity-80">{input.length} / 3000</span>
                </div>
                {live.length > 0 && <p className="rise flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-slate-50 px-4 py-2.5 text-sm dark:bg-slate-800/50">
                  <span className="font-semibold">So far:</span>
                  {LABELS.map(l => <span key={l} className="flex items-center gap-1.5">{dot(l)}{liveShown.filter(f => f.label === l).length} {KIND[l].word.toLowerCase()}</span>)}
                </p>}
                <button className="btn primary group w-full !py-4 text-lg" onClick={run}>Check this message <IconArrowRight className="icon-slide size-5" /></button>
              </div>}

              {/* 2 to 5: the client's message stays on the left */}
              {step > 0 && <div className="grid items-start gap-6 lg:grid-cols-12">
                <aside className="lg:col-span-5 xl:col-span-4">
                  <div className="space-y-3 lg:sticky lg:top-6">
                    <Settled done={confirmedCount(found)} total={total} />
                    <h3 className="pt-2 text-sm font-semibold">Client’s message</h3>
                    <p ref={messageBox} className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl bg-linear-to-br from-slate-900 to-[#14233d] p-5 text-lg leading-relaxed text-white lg:max-h-[65vh] dark:from-slate-800/90 dark:to-slate-800/60 dark:text-slate-100 dark:ring-1 dark:ring-slate-700">{renderHighlights(text, found)}</p>
                    {changes && reply && <p className="rise max-h-28 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-300 p-3 text-sm dark:border-slate-700"><b>Client’s reply: </b>{reply}</p>}
                  </div>
                </aside>
                <div className="space-y-6 lg:col-span-7 xl:col-span-8">

                {/* 2. Review */}
                {step === 1 && <>
                  {(['confirmed', 'unclear'] as const).filter(l => shown.some(f => f.label === l)).map(l => <div key={l}>
                    <h3 className="mb-2 flex items-center gap-2 font-bold">{dot(l)}{KIND[l].word}<span className="font-normal opacity-80">· {KIND[l].hint} ({shown.filter(f => f.label === l).length})</span></h3>
                    <ul className="stagger grid gap-2 xl:grid-cols-2">{shown.filter(f => f.label === l).map(f => <li key={f.key}>
                      <button type="button" onClick={() => showProof(f)} className={`tile group flex h-full w-full cursor-pointer items-center justify-between gap-3 border-l-4 px-3 py-2.5 text-left ${KIND[l].row}`}>
                        <span><b>{f.name}</b> <span className="opacity-80">{quotesOf(f)}</span></span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-semibold opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><IconEye className="size-4" />Show</span>
                      </button>
                    </li>)}</ul>
                  </div>)}
                  {shown.some(f => f.label === 'missing') && <div>
                    <h3 className="mb-2 flex items-center gap-2 font-bold">{dot('missing')}Missing<span className="font-normal opacity-80">· {KIND.missing.hint} ({shown.filter(f => f.label === 'missing').length})</span></h3>
                    <ul className="stagger flex flex-wrap gap-2">{shown.filter(f => f.label === 'missing').map(f => <li key={f.key} className={`rounded-full border px-3 py-1 text-sm ${KIND.missing.row}`}>{f.name}</li>)}</ul>
                  </div>}
                  <p className="text-sm opacity-80">Tip: click a confirmed or unclear item to see its words in the message.</p>
                  <details className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm dark:border-slate-700">
                    <summary className="cursor-pointer font-semibold">Did we miss something? Mark it yourself</summary>
                    <p className="my-2">Highlight words in the client’s message, choose what they answer, then confirm.</p>
                    <div className="flex flex-wrap gap-2">
                      <select className="btn dark:bg-slate-900" aria-label="What the words answer" value={pick} onChange={e => setPick(e.target.value)}>{found.map(f => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
                      <button className="btn" onClick={promote}>Confirm selection</button>
                    </div>
                  </details>
                </>}

                {/* 3. Brief */}
                {step === 2 && <>
                  <section aria-labelledby="from-client">
                    <h3 id="from-client" className="mb-3 flex items-center gap-2 font-bold">{dot('confirmed')}From the client</h3>
                    {found.some(f => f.label === 'confirmed')
                      ? <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{found.filter(f => f.label === 'confirmed').map(field)}</div>
                      : <p className="text-sm">Nothing was stated clearly yet.</p>}
                  </section>
                  <section aria-labelledby="still-open">
                    <h3 id="still-open" className="mb-3 flex items-center gap-2 font-bold">{dot('missing')}Still to confirm<span className="font-normal opacity-80">· ask the client, or type what you know</span></h3>
                    <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{found.filter(f => f.label !== 'confirmed').map(field)}</div>
                  </section>
                  <details open className="rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-700/70">
                    <summary className="cursor-pointer font-bold">Deliverables checklist ({items.length})</summary>
                    <p className="mt-1 mb-3 text-sm opacity-80">What the client asked for. Tick items as you deliver them.</p>
                    {items.length ? <ul className="space-y-2">{items.map(i => <li key={i.id} className="flex items-center gap-2">
                      <input type="checkbox" aria-label={`Done: ${i.text}`} checked={i.done} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, done: e.target.checked } : x))} />
                      <input className={`field !p-2 text-sm ${i.done ? 'line-through opacity-60' : ''}`} aria-label="Checklist item" maxLength={200} value={i.text} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, text: e.target.value } : x))} />
                      <button className="btn group !px-3 hover:!border-rose-700 hover:text-rose-800 dark:hover:!border-rose-400/60 dark:hover:text-rose-300" aria-label={`Remove: ${i.text}`} onClick={() => removeItem(i)}><IconX className="icon-spin size-4" /></button>
                    </li>)}</ul> : <p className="text-sm">Nothing confirmed yet. Add your own items below.</p>}
                    <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); addItem() }}>
                      <input className="field !p-2 text-sm" aria-label="New checklist item" maxLength={200} placeholder="Add an item" value={draft} onChange={e => setDraft(e.target.value)} />
                      <button className="btn group" type="submit"><IconPlus className="icon-pop size-4" />Add</button>
                    </form>
                  </details>
                  {saveRow}
                </>}

                {/* 4. Ask */}
                {step === 3 && (ranked.length ? <>
                  <ol className="stagger space-y-2">{ranked.map(q => {
                    const off = isOff(q.key)
                    return <li key={q.key} className={`flex items-start gap-3 rounded-xl p-3 ${off ? 'border-2 border-dashed border-slate-400 dark:border-slate-600' : 'border border-slate-200 bg-slate-50 dark:border-slate-700/60 dark:bg-slate-800/50'}`}>
                      <input type="checkbox" className="mt-1.5" aria-label={`Ask about ${q.name}`} checked={!off} onChange={e => setQOff({ ...qOff, [q.key]: !e.target.checked })} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold">
                          <span>{q.name}</span>
                          {off && <span>· not asked</span>}
                          <span className="ml-auto flex items-center gap-1" title={`Affects ${q.impact}`}><span aria-hidden="true" className="tracking-tighter">{DOTS[q.priority]}</span>{q.priority}<span className="sr-only"> priority, affects {q.impact}</span></span>
                        </div>
                        <textarea className="field q-text mt-1 !p-2 text-sm" rows={1} maxLength={300} aria-label={`Question about ${q.name}`} value={qText(q)} onChange={e => setQEdits({ ...qEdits, [q.key]: e.target.value })} />
                        {byYou(q.key) && <p className="mt-1 text-xs text-sky-900 dark:text-sky-200"><span aria-hidden="true">✎ </span>You filled this in (“{edits[q.key]?.trim()}”). {off ? 'Tick it to ask anyway.' : 'Asking anyway.'}</p>}
                      </div>
                    </li>
                  })}</ol>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold">Your message</h3>
                      <div role="group" aria-label="Message format" className="flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                        {['Email', 'Chat'].map((n, i) => <button key={n} aria-pressed={chat === !!i} className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold ${chat === !!i ? 'bg-white shadow-sm dark:bg-slate-600' : ''}`} onClick={() => setChat(!!i)}>{n}</button>)}
                      </div>
                    </div>
                    <div key={chat ? 'chat' : 'email'} className={`rise whitespace-pre-wrap p-5 text-slate-900 dark:text-slate-100 ${chat ? 'rounded-2xl rounded-br-none bg-emerald-50 dark:bg-emerald-400/10' : 'rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-800/60'}`}>{asked.length ? message : 'No questions selected.'}</div>
                    <button className="btn primary group w-full !py-3" disabled={!asked.length} onClick={() => copy(message, 'Message')}><IconCopy className="icon-pop size-4" />Copy message</button>
                  </div>
                  {saveRow}
                </> : <><p>Everything is confirmed. There is nothing left to ask.</p>{saveRow}</>)}

                {/* 5. Reply */}
                {step === 4 && <>
                  <textarea className="field" rows={5} maxLength={3000} aria-label="Client reply" aria-describedby="status" aria-keyshortcuts="Control+Enter Meta+Enter"
                    value={reply} onChange={e => setReply(e.target.value)} onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); update() } }} placeholder="Paste the client’s answer here" />
                  <div className="flex flex-wrap items-center gap-2">
                    <button className="btn primary group" onClick={update}><IconCheck className="icon-pop size-4" />Update my brief</button>
                    <button className="btn !px-3 !py-1.5 text-sm" onClick={() => setReply(SAMPLE_REPLY)}>Try an example reply</button>
                  </div>
                  {conflicts.length > 0 && <div className="rise space-y-3 rounded-xl border-2 border-sky-700/50 p-4 dark:border-sky-400/40">
                    <h3 className="font-bold">The reply answers something you had filled in</h3>
                    <ul className="space-y-3">{conflicts.map(c => <li key={c.key} className="text-sm">
                      <p><b>{c.name}:</b> you wrote “{c.yours}”, the client said “{c.client}”.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button className="btn primary" onClick={() => { resetField(c.key); setConflicts(conflicts.filter(x => x.key !== c.key)); notify(`${c.name} now uses the client’s words`) }}>Use the client’s words</button>
                        <button className="btn" onClick={() => setConflicts(conflicts.filter(x => x.key !== c.key))}>Keep mine</button>
                      </div>
                    </li>)}</ul>
                  </div>}
                  {changes && changes.length > 0 && progress && <div className="rise space-y-3">
                    <h3 className="font-bold">What changed <span className="font-normal opacity-80">· {progress.before} → {progress.after} of {total} confirmed</span></h3>
                    <ul className="stagger space-y-2">{changes.map(c => <li key={c.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-700/70">
                      <b className="mr-1">{c.name}</b>
                      <span className="sr-only">before:</span>{pill(c.from as Label, c.was ? `“${c.was}”` : 'not mentioned')}
                      <IconArrowRight className="size-4 opacity-70" />
                      <span className="sr-only">after:</span>{pill(c.to as Label, `“${c.quote}”`)}
                    </li>)}</ul>
                  </div>}
                </>}

                </div>
              </div>}

              <p id="status" role="status" className="font-semibold text-amber-800 dark:text-amber-200">{note}</p>
              {step > 0 && <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-5 dark:border-slate-800">
                <button className="btn group" onClick={() => go(step - 1)}><IconArrowLeft className="icon-slide-back size-4" />Back</button>
                <button className="btn primary group !px-5 !py-3" onClick={() => go(step === 4 ? 2 : step + 1)}>Next: {NEXT[step]}<IconArrowRight className="icon-slide size-4" /></button>
              </div>}
            </section>

            {/* Extras, kept out of the way */}
            <footer className="space-y-4 pt-2">
              <AccuracyPanel />
              <p className="text-center text-sm opacity-80">
                Tip: press <kbd className="rounded border border-slate-400 px-1.5 py-0.5 font-sans text-xs dark:border-slate-500">{SHORTCUT}</kbd> to check a message or apply a reply.
                <span className="block sm:inline"> · Draft for your review, not a contract. Your text stays in this browser.</span>
              </p>
            </footer>
          </main>
        </div>

        {/* Toasts: always-present live region, so each new message is announced */}
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
          {toast && <div key={toast.id} className="toast flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 font-semibold text-white shadow-xl ring-1 ring-white/10 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-600">
            <IconCheck className="size-5 text-emerald-400" />{toast.text}
          </div>}
        </div>
        <Confetti burst={burst} />
      </div>
      {text && <PrintBrief data={exportData()} found={found} />}
    </>
  )
}
