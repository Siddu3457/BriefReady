import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { DECISIONS, SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { analyze, type Finding, type Label } from './engine/ruleEngine'
import { applyReply, type Change } from './engine/replyLoop'
import { rankQuestions, formatMessage, type Priority } from './engine/questions'
import { toMarkdown, type ExportData } from './engine/exportMarkdown'
import { mergeChecklist, MAX_ITEMS, type Item } from './engine/checklist'
import { clientWords, fieldSource } from './engine/briefFields'
import Confetti from './components/Confetti'
import PrintBrief from './components/PrintBrief'
import { CountUp, Meter } from './components/Meter'
import { Arrow, ArrowButton, GuideArrow, useIdle } from './components/Arrow'
import { NextBar, Stepper } from './components/Wayfinding'
import { IconConfirmed, IconCopy, IconDownload, IconMissing, IconPaste, IconPlus, IconPrint, IconSave, IconShield, IconUnclear, IconX } from './components/Icons'
import { useToast } from './lib/toast'
import { useAuth } from './lib/auth'
import { rememberReturn } from './lib/router'
import { registerWorkspace, takeStash, type Snapshot } from './lib/snapshot'
import { saveBrief } from './lib/briefs'
import { authMessage } from './lib/validate'

const STEPS = ['Paste', 'Review', 'Brief', 'Ask', 'Update']
// Forward buttons name the outcome, not the technology.
const NEXT: Record<number, string> = { 1: 'Build my brief', 2: 'Get my questions', 3: 'Paste the client’s reply' }
const LIMIT = 3000

export const STATUS: Record<Label, { word: string; Icon: (p: { className?: string }) => JSX.Element; cls: string; help: string }> = {
  confirmed: { word: 'Confirmed', Icon: IconConfirmed, cls: 's-confirmed', help: 'Stated clearly' },
  unclear: { word: 'Unclear', Icon: IconUnclear, cls: 's-unclear', help: 'Too vague to build from' },
  missing: { word: 'Missing', Icon: IconMissing, cls: 's-missing', help: 'Needs your answer' },
}
const LABELS = ['confirmed', 'unclear', 'missing'] as const
// Highlights differ by underline style as well as colour, so they also read in greyscale.
const MARK: Record<Label, string> = {
  confirmed: 'bg-ok-bg underline decoration-ok decoration-2 underline-offset-4',
  unclear: 'bg-warn-bg underline decoration-warn decoration-dotted decoration-2 underline-offset-4',
  missing: '',
}
// Priority: shape and word, no extra colour.
const PRIORITY: Record<Priority, string> = {
  High: 'bg-ink text-paper',
  Medium: 'border border-ink text-ink',
  Low: 'border border-line text-muted',
}

export function StatusPill({ label }: { label: Label }) {
  const { word, Icon, cls } = STATUS[label]
  return <span className={`pill ${cls}`}><Icon className="size-4" />{word}</span>
}

const DECISION_KEYS = DECISIONS.map(d => d.key)
const confirmedCount = (list: Finding[]) => list.filter(f => f.label === 'confirmed' && DECISION_KEYS.includes(f.key)).length
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SHORTCUT = IS_MAC ? '⌘ + Enter' : 'Ctrl + Enter'
const isSubmitKey = (e: KeyboardEvent) => e.key === 'Enter' && (e.ctrlKey || e.metaKey)
const GUIDE_KEY = 'briefready-guide-seen'
const guideSeen = () => { try { return !!localStorage.getItem(GUIDE_KEY) } catch { return true } }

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
    return k ? <mark key={i} data-keys={k.keys.join(' ')} title={`${k.names.join(', ')}: ${STATUS[k.label].word}`} className={`rounded-[4px] px-0.5 text-ink ${MARK[k.label]}`}>{p}</mark> : p
  })
}

export default function Workspace({ active }: { active: boolean }) {
  const notify = useToast()
  const { configured, user } = useAuth()
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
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
  const [burst, setBurst] = useState(0)
  const [qEdits, setQEdits] = useState<Record<string, string>>({})
  const [qOff, setQOff] = useState<Record<string, boolean>>({})
  const [conflicts, setConflicts] = useState<{ key: string; name: string; yours: string; client: string }[]>([])
  const [showAll, setShowAll] = useState(false)
  const [justPasted, setJustPasted] = useState(false)
  const [guide, setGuide] = useState(() => !guideSeen())
  const [sample, setSample] = useState(0)
  const [saving, setSaving] = useState<'closed' | 'open' | 'busy'>('closed')
  const [saveTitle, setSaveTitle] = useState('')
  const [saveOriginal, setSaveOriginal] = useState(false)
  const [tipClosed, setTipClosed] = useState(false)
  const nextId = useRef(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  const messageBox = useRef<HTMLParagraphElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const checkBtn = useRef<HTMLButtonElement>(null)
  const lastCount = useRef(0)
  const idle = useIdle(3000)
  const hasResult = found.length > 0

  // Each step replaces the content on screen, so move focus to its heading; keyboard and screen-reader users land on the new step.
  useEffect(() => { if (first.current) { first.current = false; return } heading.current?.focus() }, [step])

  // The brief box shows the client's words, or stays empty with a "To be confirmed" placeholder that vanishes as you type.
  // Anything the user types is theirs, never the client's: it is marked "Added by you" on screen and in every export.
  const shownField = (f: Finding) => edits[f.key] ?? clientWords(f)
  const src = (f: Finding) => fieldSource(f, edits[f.key])
  const byYou = (key: string) => { const f = found.find(x => x.key === key); return !!f && src(f).source === 'you' }
  function resetField(key: string) { setEdits(e => { const n = { ...e }; delete n[key]; return n }) }
  const ranked = rankQuestions(found)
  const qText = (q: { key: string; text: string }) => qEdits[q.key] ?? q.text
  // A question whose field you filled in yourself starts unticked; you can still tick it to ask anyway.
  const isOff = (key: string) => qOff[key] ?? byYou(key)
  const asked = ranked.filter(q => !isOff(q.key))
  const message = formatMessage(asked.map(qText).filter(t => t.trim()), chat ? 'chat' : 'email')
  // Style is not one of the 13 decisions, so an absent style is not a gap worth showing
  const shown = found.filter(f => !(f.key === 'style' && f.label === 'missing'))
  const openNames = shown.filter(f => f.label !== 'confirmed' && f.key !== 'deliverable').map(f => f.name)
  const total = DECISION_KEYS.length
  const openCount = total - confirmedCount(found)
  // Most important first: open items in question order, then what is confirmed.
  const rank = new Map(ranked.map((q, i) => [q.key, i]))
  const ordered = [...shown].sort((a, b) => {
    const w = (f: Finding) => (f.label === 'confirmed' ? 1000 : 0) + (rank.get(f.key) ?? 500)
    return w(a) - w(b)
  })

  // New Confirmed findings (after Check, a manual confirm or a client reply) join the checklist; the user's edits stay.
  useEffect(() => { setItems(prev => mergeChecklist(prev, found, removed)) }, [found, removed])

  // Celebrate once when the last key decision becomes Confirmed.
  useEffect(() => {
    const n = confirmedCount(found)
    if (hasResult && n === total && lastCount.current < total) {
      setBurst(Date.now())
      notify('Every key decision is confirmed. Ready to quote!')
    }
    lastCount.current = n
  }, [found, hasResult, total, notify])

  // Other screens (My briefs, Google sign-in) can read or load the current work.
  const snapshot = (): Snapshot => ({ v: 1, found, edits, items, removed, qEdits, qOff, chat })
  function load(s: Snapshot, original: string, at = 2) {
    lastCount.current = confirmedCount(s.found)
    setText(original); setInput(original); setFound(s.found); setEdits(s.edits ?? {}); setItems(s.items ?? []); setRemoved(s.removed ?? [])
    setQEdits(s.qEdits ?? {}); setQOff(s.qOff ?? {}); setChat(!!s.chat); setConflicts([]); setChanges(null); setProgress(null); setReply('')
    setReached(4); setShowAll(false); setNote(''); setStep(at)
  }
  const latest = useRef({ snapshot, load, text, input, step, hasResult })
  latest.current = { snapshot, load, text, input, step, hasResult }
  useEffect(() => {
    registerWorkspace({
      snapshot: () => { const l = latest.current; return l.hasResult || l.input ? { snap: l.snapshot(), text: l.text, input: l.input, step: l.step } : null },
      load: (s, t, at) => latest.current.load(s, t, at),
    })
    const back = takeStash()
    if (back) { if (back.snap.found.length) load(back.snap, back.text, back.step || 2); setInput(back.input) }
    return () => registerWorkspace(null)
  }, [])

  const go = (i: number) => { setStep(i); setReached(r => Math.max(r, i)); setNote(''); window.scrollTo(0, 0) }
  function run() {
    if (!input.trim()) { setNote('Paste the client’s message first, or try an example.'); box.current?.focus(); return }
    lastCount.current = 0
    setText(input); setFound(analyze(input)); setEdits({}); setItems([]); setRemoved([]); setDraft(''); setQEdits({}); setQOff({}); setConflicts([]); setChanges(null); setProgress(null); setReply('')
    setShowAll(false); setJustPasted(false); setReached(1); setSaving('closed'); setTipClosed(false)
    go(1)
  }
  function hideGuide() { if (guide) { setGuide(false); try { localStorage.setItem(GUIDE_KEY, '1') } catch { /* ignore */ } } }
  function onType(v: string) { setInput(v); if (v.trim()) hideGuide(); if (!v.trim()) setJustPasted(false); if (note) setNote('') }
  // After a real paste, offer "Check now" and move focus to the main button so Enter submits.
  function afterPaste(t: string) {
    hideGuide()
    if (t.trim().length >= 20) { setJustPasted(true); setTimeout(() => checkBtn.current?.focus(), 0) }
  }
  async function pasteClipboard() {
    try {
      const t = await navigator.clipboard.readText()
      if (!t.trim()) { setNote('Your clipboard is empty. Copy the client’s message first.'); return }
      setInput(t.slice(0, LIMIT)); setNote(''); afterPaste(t)
    } catch {
      setNote(`Your browser blocked clipboard access. Click in the box and press ${IS_MAC ? '⌘' : 'Ctrl'} + V instead.`)
      box.current?.focus()
    }
  }
  function tryExample() {
    const list = Object.values(SAMPLES)
    setInput(list[sample % list.length]); setSample(s => s + 1); hideGuide(); setNote('')
    setTimeout(() => checkBtn.current?.focus(), 0)
  }
  async function copy(s: string, what: string) {
    try { await navigator.clipboard.writeText(s); notify(`${what} copied`) } catch { setNote('Copy failed. Select the text and copy it with Ctrl + C.') }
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
    if (!draft.trim()) return setNote('Type an item first, then press Add.')
    if (items.length >= MAX_ITEMS) return setNote(`A checklist can hold ${MAX_ITEMS} items. Remove one to add another.`)
    setItems([...items, { id: `u${nextId.current++}`, text: draft.trim(), done: false }]); setDraft(''); setNote('')
  }
  function removeItem(i: Item) {
    setItems(items.filter(x => x.id !== i.id))
    if (i.key) setRemoved([...removed, i.key])
  }
  function promote() {
    const quote = window.getSelection()?.toString().trim() ?? ''
    if (!quote || !text.includes(quote)) return setNote('First select some words in the client’s message, then press Confirm selection.')
    setFound(found.map(f => f.key === pick ? { ...f, label: 'confirmed', quote, fromReply: false } : f))
    setNote('')
    notify('Marked as confirmed')
  }
  function update() {
    if (!reply.trim()) return setNote('Paste the client’s reply in the box first, or use the example reply.')
    const before = confirmedCount(found)
    const result = applyReply(found, reply)
    // Where you had typed your own text and the reply now gives the client's words, let the user choose.
    setConflicts(result.changes.filter(c => c.to === 'confirmed' && byYou(c.key)).map(c => ({ key: c.key, name: c.name, yours: (edits[c.key] ?? '').trim(), client: c.quote })))
    setFound(result.findings); setChanges(result.changes)
    setProgress({ before, after: confirmedCount(result.findings) })
    const n = result.changes.length
    if (n) { setNote(''); notify(`${n} open item${n === 1 ? '' : 's'} updated from the reply`) } else setNote('The reply did not answer any open item. Check it is the client’s answer to your questions.')
  }
  // Click a quote: scroll its phrase into view in the client's message and outline it.
  function showProof(f: Finding) {
    const mark = messageBox.current?.querySelector<HTMLElement>(`mark[data-keys~="${f.key}"]`)
    if (!mark) return setNote(f.fromReply ? `${f.name} was answered in the client’s reply.` : `${f.name} has no phrase in the message.`)
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    mark.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
    mark.classList.remove('flash'); void mark.offsetWidth; mark.classList.add('flash')
    setTimeout(() => mark.classList.remove('flash'), 1600)
    setNote(`Showing “${f.quote}” in the client’s message.`)
  }
  async function save() {
    setSaving('busy')
    try {
      await saveBrief(saveTitle, snapshot(), saveOriginal ? text : null)
      setSaving('closed'); notify('Saved to My briefs')
    } catch (e) { setSaving('open'); setNote(`Not saved. ${authMessage(e)}`) }
  }
  function openSave() {
    const deliverable = found.find(f => f.key === 'deliverable' && f.label !== 'missing')?.quote
    setSaveTitle(deliverable ? `${deliverable.charAt(0).toUpperCase()}${deliverable.slice(1)} brief` : text.trim().slice(0, 48) || 'Untitled brief')
    setSaveOriginal(false); setSaving('open')
  }

  const yours = <span className="pill border border-ink text-ink"><span aria-hidden="true">✎</span>Added by you</span>
  const statusLine = <p id="status" role="status" className="min-h-6 text-[15px] font-medium text-ink">{note}</p>

  // ---------- Home: the first step is the landing page ----------
  if (step === 0) return (
    <div hidden={!active} className={idle ? 'idle' : ''}>
      <section className="narrow relative pt-12 pb-40 sm:pt-20 sm:pb-20">
        <h1 ref={heading} tabIndex={-1} className="text-center text-[38px] font-semibold leading-[1.08] tracking-[-0.02em] outline-none sm:text-[56px] lg:text-[64px]">
          Turn a vague client message into a clear brief.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-center text-[17px] text-muted sm:text-lg">Paste it below. See what is decided, what is vague and what to ask.</p>

        <div className="relative mt-10">
          {guide && <>
            <GuideArrow label="1. Paste" className="absolute right-full top-[-12px] mr-1 hidden xl:flex" />
            <GuideArrow label="2. Check" flip className="absolute left-full bottom-[-64px] ml-1 hidden xl:flex" />
          </>}
          <div className="card relative !p-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink sm:!p-3">
            <label htmlFor="request" className="sr-only">Client’s message</label>
            <textarea id="request" ref={box} autoFocus rows={7} maxLength={LIMIT} aria-describedby="request-count status" aria-keyshortcuts="Control+Enter Meta+Enter"
              className="block min-h-[180px] w-full resize-y rounded-[14px] bg-transparent p-3 text-[17px] leading-relaxed text-ink outline-none"
              placeholder="Paste the client’s message here..."
              value={input} onChange={e => onType(e.target.value)} onPaste={e => afterPaste(e.clipboardData.getData('text'))}
              onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); run() } }} />
            <div className="flex flex-wrap items-center gap-2 px-2 pb-1 pt-2 text-sm text-muted">
              {typeof navigator.clipboard?.readText === 'function' &&
                <button type="button" onClick={pasteClipboard} className="btn btn-sm"><IconPaste className="size-4" />Paste from clipboard</button>}
              {justPasted && input.trim()
                ? <button type="button" onClick={run} className="group inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-raised px-3 font-medium text-ink">Check now<Arrow /></button>
                : <span className="hidden px-1 md:inline">{SHORTCUT} to check</span>}
              <span id="request-count" className="ml-auto px-1 tabular-nums">{input.length.toLocaleString()} / 3,000</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={tryExample} className="group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-[15px] font-medium text-ink hover:underline hover:underline-offset-4">Try an example<Arrow /></button>
          <div className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:border-t max-sm:border-line max-sm:bg-canvas/95 max-sm:p-3 max-sm:backdrop-blur-md">
            <ArrowButton ref={checkBtn} variant="primary" next onClick={run} disabled={!input.trim()} className="min-h-12 w-full px-6 text-base">Check this request</ArrowButton>
          </div>
        </div>
        <div className="mt-3">{statusLine}</div>
        <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted"><IconShield className="size-4" />Runs in your browser. Nothing you paste is stored.</p>
      </section>
    </div>
  )

  // ---------- Result screens ----------
  const clientMessage = (
    <div className="space-y-4 lg:sticky lg:top-20">
      <div className="card !p-5"><Meter id="brief" done={confirmedCount(found)} total={total} /></div>
      <div className="card !p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-muted"><IconPaste className="size-4" />Client’s message</h2>
        {text
          ? <p ref={messageBox} className="max-h-60 overflow-y-auto whitespace-pre-wrap text-[17px] leading-relaxed lg:max-h-[55vh]">{renderHighlights(text, found)}</p>
          : <p className="text-[15px] text-muted">The original request was not saved with this brief. Quotes still show on each decision.</p>}
        {text && <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
          <span><mark className={`rounded px-1 text-ink ${MARK.confirmed}`}>solid line</mark> Confirmed</span>
          <span><mark className={`rounded px-1 text-ink ${MARK.unclear}`}>dotted line</mark> Unclear</span>
        </p>}
      </div>
      {changes && reply && <div className="card rise !p-5 text-[15px]"><h2 className="mb-1 font-semibold">Client’s reply</h2><p className="max-h-32 overflow-y-auto whitespace-pre-wrap">{reply}</p></div>}
    </div>
  )

  const exportButtons = <>
    <button className="btn" onClick={download}><IconDownload className="size-4" />Download .md</button>
    <button className="btn" onClick={() => window.print()}><IconPrint className="size-4" />Print / PDF</button>
  </>

  const findingCard = (f: Finding) => (
    <li key={f.key} className="tile rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><b className="font-semibold">{f.name}</b><StatusPill label={f.label} /></div>
      {f.label === 'missing'
        ? <p className="mt-1.5 text-[15px] text-muted">Not mentioned. {STATUS.missing.help}.</p>
        : <>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {[f.quote, ...(f.also ?? [])].map(q => (
                <button key={q} type="button" onClick={() => showProof({ ...f, quote: q })} aria-label={`Show “${q}” in the client’s message`}
                  className="cursor-pointer rounded-md text-left text-[15px] text-ink hover:underline hover:underline-offset-4">
                  <span aria-hidden="true" className="mr-1 text-muted">↳</span>“{q}”
                </button>
              ))}
            </div>
            {f.label === 'unclear' && <p className="mt-1 text-[14px] text-muted">{STATUS.unclear.help}.</p>}
          </>}
    </li>
  )

  let body: ReactNode = null
  let title = ''
  let sub = ''

  if (step === 1) {
    title = openCount ? `${openCount} of ${total} decisions are still open.` : `All ${total} decisions are confirmed.`
    sub = openCount ? 'Here is what the client said, word for word, and what you still need to ask.' : 'The client answered everything. Build the brief and get started.'
    const rest = ordered.slice(3)
    body = <>
      {ranked.length > 0 && <div><ArrowButton onClick={() => copy(formatMessage(ranked.map(q => q.text), 'email'), 'Questions')}><IconCopy className="size-4" />Copy questions to send</ArrowButton></div>}
      <ul className="grid grid-cols-3 gap-2 sm:gap-3">{LABELS.map(l => (
        <li key={l} className="panel !p-3 sm:!p-4">
          <b className="block text-3xl font-semibold tabular-nums sm:text-4xl"><CountUp id={`count-${l}`} value={shown.filter(f => f.label === l).length} /></b>
          <StatusPill label={l} />
        </li>
      ))}</ul>
      <div>
        <h2 className="mb-3 text-lg font-semibold">Most important first</h2>
        <ul className="grid gap-3">{ordered.slice(0, 3).map(findingCard)}</ul>
        {rest.length > 0 && <>
          {showAll && <ul id="all-findings" className="mt-3 grid gap-3">{rest.map(findingCard)}</ul>}
          <button type="button" aria-expanded={showAll} aria-controls="all-findings" onClick={() => setShowAll(s => !s)}
            className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-lg px-1 text-[15px] font-medium text-ink underline underline-offset-4 hover:no-underline">
            {showAll ? 'Show fewer' : `Show all ${shown.length} decisions`}
          </button>
        </>}
      </div>
      <details className="rounded-2xl border border-dashed border-field p-4">
        <summary className="cursor-pointer font-medium">Did we miss something?</summary>
        <p className="my-2 text-[15px] text-muted">Select words in the client’s message, choose what they answer, then confirm.</p>
        <div className="flex flex-wrap gap-2">
          <select className="btn" aria-label="What the selected words answer" value={pick} onChange={e => setPick(e.target.value)}>{found.map(f => <option key={f.key} value={f.key}>{f.name}</option>)}</select>
          <button className="btn" onClick={promote}>Confirm selection</button>
        </div>
      </details>
    </>
  }

  if (step === 2) {
    title = 'Your project brief'
    sub = 'Only the client’s own words are filled in. Type over anything to change it.'
    body = <>
      {configured && !user && !tipClosed && <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-raised p-3 pl-4 text-[15px]">
        <a href="#/login" onClick={() => rememberReturn('/')} className="group inline-flex items-center gap-1.5 font-medium">Want to keep this? Sign in to save it<Arrow /></a>
        <button type="button" aria-label="Dismiss tip" onClick={() => setTipClosed(true)} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-surface"><IconX className="size-4" /></button>
      </div>}
      <div className="panel">
        <h2 className="font-semibold">Deliverables checklist</h2>
        <p className="mb-3 text-[15px] text-muted">Built from what the client confirmed. Edit, tick, remove or add your own.</p>
        {items.length ? <ul className="space-y-2">{items.map(i => <li key={i.id} className="flex items-center gap-2">
          <input type="checkbox" aria-label={`Done: ${i.text}`} checked={i.done} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, done: e.target.checked } : x))} />
          <input className={`field !p-2 text-[15px] ${i.done ? 'line-through' : ''}`} aria-label="Checklist item" maxLength={200} value={i.text} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, text: e.target.value } : x))} />
          <button className="btn !px-3" aria-label={`Remove: ${i.text}`} onClick={() => removeItem(i)}><IconX className="size-4" /></button>
        </li>)}</ul> : <p className="text-[15px] font-medium">Nothing confirmed yet. Add your own items below.</p>}
        <form className="mt-3 flex gap-2" onSubmit={e => { e.preventDefault(); addItem() }}>
          <input className="field !p-2 text-[15px]" aria-label="New checklist item" maxLength={200} placeholder="Add an item" value={draft} onChange={e => setDraft(e.target.value)} />
          <button className="btn" type="submit"><IconPlus className="size-4" />Add</button>
        </form>
        {openNames.length > 0 && <p className="mt-3 text-[15px]"><b className="font-semibold">To be confirmed:</b> {openNames.join(', ')}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{found.map(f => {
        const s = src(f)
        const client = clientWords(f)
        return <div key={f.key}>
          <label htmlFor={`field-${f.key}`} className="flex flex-wrap items-center justify-between gap-2 font-medium">{f.name}<span className="flex gap-1">{s.source === 'you' && yours}<StatusPill label={f.label} /></span></label>
          <input id={`field-${f.key}`} className={`field mt-1.5 ${s.source === 'open' ? 'border-dashed' : ''} ${s.source === 'you' ? '!border-2 !border-ink' : ''}`} placeholder="To be confirmed" value={shownField(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} />
          {s.source === 'you' && <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
            <span>Not from the client{client && <> · client said “{client}”</>}</span>
            <button type="button" className="link text-[13px]" onClick={() => resetField(f.key)}>{client ? 'Use the client’s words' : 'Clear'}</button>
          </p>}
        </div>
      })}</div>
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => copy(toMarkdown(exportData()), 'Brief')}><IconCopy className="size-4" />Copy brief</button>
        {exportButtons}
        {user && saving === 'closed' && <button className="btn" onClick={openSave}><IconSave className="size-4" />Save to my account</button>}
      </div>
      {user && saving !== 'closed' && <form className="panel rise space-y-3" onSubmit={e => { e.preventDefault(); save() }}>
        <h2 className="font-semibold">Save to my account</h2>
        <p className="text-[15px] text-muted">This will store this brief{saveOriginal ? ' (and the original request)' : ''} in your account. Nothing is sent until you press Save.</p>
        <div>
          <label htmlFor="save-title" className="font-medium">Title</label>
          <input id="save-title" className="field mt-1" maxLength={120} value={saveTitle} onChange={e => setSaveTitle(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={saveOriginal} disabled={!text} onChange={e => setSaveOriginal(e.target.checked)} />Also save the original request text</label>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving === 'busy'}>{saving === 'busy' ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSaving('closed')}>Cancel</button>
        </div>
      </form>}
    </>
  }

  if (step === 3) {
    title = 'Questions to send'
    sub = 'Most important first. Edit the wording, untick what you don’t need, then copy.'
    body = ranked.length ? <div className="grid items-start gap-6">
      <ol className="space-y-3">{ranked.map((q, i) => <li key={q.key} className={`rounded-2xl p-4 ${isOff(q.key) ? 'border border-dashed border-field' : 'border border-line'}`}>
        <div className="mb-2 flex items-center gap-2">
          <input type="checkbox" id={`ask-${q.key}`} checked={!isOff(q.key)} onChange={e => setQOff({ ...qOff, [q.key]: !e.target.checked })} />
          <label htmlFor={`ask-${q.key}`} className="cursor-pointer font-semibold">{i + 1}. {q.name}</label>
          <span className="ml-auto flex items-center gap-2">{isOff(q.key) && <span className="text-[13px] font-medium text-muted">Not asked</span>}<span className={`pill ${PRIORITY[q.priority]}`}>{q.priority}</span></span>
        </div>
        <textarea className="field text-[15px]" rows={2} maxLength={300} aria-label={`Question about ${q.name}`} value={qText(q)} onChange={e => setQEdits({ ...qEdits, [q.key]: e.target.value })} />
        <span className="mt-1 block text-[14px] text-muted">Affects {q.impact}</span>
        {byYou(q.key) && <span className="mt-1 block text-[14px] text-muted"><span aria-hidden="true">✎ </span>You filled this in yourself (“{edits[q.key]?.trim()}”). {isOff(q.key) ? 'Tick it to ask the client anyway.' : 'You are asking the client anyway.'}</span>}
      </li>)}</ol>
      <div className="space-y-3">
        <div role="group" aria-label="Message format" className="inline-flex rounded-xl border border-line bg-raised p-1">
          {['Email', 'Chat'].map((n, i) => <button key={n} type="button" aria-pressed={chat === !!i} onClick={() => setChat(!!i)}
            className={`min-h-10 cursor-pointer rounded-lg px-4 text-[15px] font-medium ${chat === !!i ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{n}</button>)}
        </div>
        <div className={`whitespace-pre-wrap border border-line p-5 text-[15px] ${chat ? 'rounded-2xl rounded-br-sm bg-raised' : 'rounded-2xl bg-surface'}`}>{asked.length ? message : 'No questions selected. Tick at least one question to build the message.'}</div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={!asked.length} onClick={() => copy(message, 'Message')}><IconCopy className="size-4" />Copy message</button>
          {exportButtons}
        </div>
      </div>
    </div> : <div className="space-y-3"><p>Everything is confirmed. There is nothing left to ask.</p><div className="flex flex-wrap gap-2">{exportButtons}</div></div>
  }

  if (step === 4) {
    title = 'Paste the client’s reply'
    sub = 'We’ll update the brief and show exactly what changed.'
    body = <>
      <div>
        <label htmlFor="reply" className="sr-only">Client’s reply</label>
        <textarea id="reply" className="field min-h-40 text-[17px]" rows={6} maxLength={LIMIT} aria-describedby="status" aria-keyshortcuts="Control+Enter Meta+Enter"
          value={reply} onChange={e => setReply(e.target.value)} onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); update() } }} placeholder="Paste the client’s answer here..." />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ArrowButton variant={changes?.length ? 'secondary' : 'primary'} onClick={update}>Update my brief</ArrowButton>
        <button className="btn btn-ghost" onClick={() => setReply(SAMPLE_REPLY)}>Use example reply</button>
        <span className="text-sm text-muted">or press {SHORTCUT}</span>
      </div>
      {conflicts.length > 0 && <div className="rise space-y-3 rounded-2xl border-2 border-ink p-4">
        <h2 className="font-semibold">The reply answers something you had filled in</h2>
        <ul className="space-y-3">{conflicts.map(c => <li key={c.key} className="text-[15px]">
          <p><b>{c.name}:</b> you wrote “{c.yours}”, the client said “{c.client}”.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn" onClick={() => { resetField(c.key); setConflicts(conflicts.filter(x => x.key !== c.key)); notify(`${c.name} now uses the client’s words`) }}>Use the client’s words</button>
            <button className="btn btn-ghost" onClick={() => setConflicts(conflicts.filter(x => x.key !== c.key))}>Keep mine</button>
          </div>
        </li>)}</ul>
      </div>}
      {changes && changes.length > 0 && progress && <div className="rise space-y-4">
        <div className="panel flex flex-wrap items-center gap-3">
          <h2 className="font-semibold">What changed</h2>
          <p className="flex items-center gap-1.5 text-[15px]">Key decisions confirmed: <b className="tabular-nums">{progress.before}</b><Arrow className="size-4" /><b className="tabular-nums">{progress.after}</b> of {total}</p>
        </div>
        <ul className="grid gap-3">{changes.map(c => <li key={c.key} className="rounded-2xl border border-line p-4">
          <b className="font-semibold">{c.name}</b>
          <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 text-[15px]">
            <div className="rounded-xl bg-raised p-3">
              <span className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted">Before</span>
              <StatusPill label={c.from as Label} />
              <span className="mt-1 block">{c.was ? `“${c.was}”` : 'Not mentioned'}</span>
            </div>
            <Arrow className="size-5 self-center text-muted" />
            <div className="rounded-xl bg-raised p-3">
              <span className="mb-1 block text-[12px] font-semibold uppercase tracking-wide text-muted">After</span>
              <StatusPill label={c.to as Label} />
              <span className="mt-1 block">“{c.quote}”</span>
            </div>
          </div>
        </li>)}</ul>
      </div>}
    </>
  }

  return (
    <div hidden={!active}>
      <div className="wrap pt-6 pb-32 print:hidden">
        <Stepper names={STEPS} step={step} reached={reached} onGo={go} />
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <aside aria-label="Client’s message and progress">{clientMessage}</aside>
          <section key={step} aria-labelledby="step-title" className="card rise space-y-6">
            <div>
              <h1 id="step-title" ref={heading} tabIndex={-1} className="text-[28px] font-semibold leading-tight tracking-[-0.02em] outline-none sm:text-[32px]">{title}</h1>
              {sub && <p className="mt-2 text-muted">{sub}</p>}
            </div>
            {body}
            {statusLine}
          </section>
        </div>
      </div>
      {active && (step < 4
        ? <NextBar onBack={() => go(step - 1)} next={NEXT[step]} nextName={STEPS[step + 1]} onNext={() => go(step + 1)} />
        : <NextBar onBack={() => go(3)} next={changes?.length ? 'See the updated brief' : undefined} nextName="Brief" onNext={() => go(2)} />)}
      <Confetti burst={burst} />
      {hasResult && active && <PrintBrief data={exportData()} found={found} />}
    </div>
  )
}
