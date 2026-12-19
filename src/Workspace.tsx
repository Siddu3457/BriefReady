import { plausibleProblem } from './engine/plausible'
import { pickedText, splitWords, tapWord, type Pick } from './lib/wordPick'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { AutoTextarea } from './components/AutoTextarea'
import { DECISIONS, SAMPLES, SAMPLE_REPLY } from './data/decisionsAndRules'
import { type Finding, type Label } from './engine/ruleEngine'
import { analyzeAny, analyzeThread, choose, conflictQuestion, messageLabel, openConflicts, resolveConflict, type Conflict, type Source, type ThreadResult } from './engine/thread'
import { CHAT_ACCEPT, readChatFile } from './lib/chatFile'
import { SAMPLE_THREAD } from './data/threadSamples'
import { HINDI_KEY } from './data/hindiKey'
import { applyReply, type Change } from './engine/replyLoop'
import { rankQuestions, formatMessage, mailtoLink, replyLanguage, whatsappReply, whatsappLink, REPLY_MAX } from './engine/questions'
import { doneCount, toMarkdown, type ExportData } from './engine/exportMarkdown'
import { isLocked, mergeChecklist, MAX_ITEMS, type Item } from './engine/checklist'
import { clientWords, fieldSource } from './engine/briefFields'
import Confetti from './components/Confetti'
import PrintBrief from './components/PrintBrief'
import Select from './components/Select'
import { Arrow, ArrowButton, useIdle } from './components/Arrow'
import SaveBar, { savedAgo } from './components/SaveBar'
import HeroArt from './components/HeroArt'
import { publishNav } from './lib/nav'
import { NextBar, Stepper } from './components/Wayfinding'
import { IconSpark, IconConfirmed, IconChat, IconCopy, IconDownload, IconMail, IconMissing, IconPaste, IconPlus, IconPrint, IconSave, IconTick, IconLock, IconUnclear, IconX } from './components/Icons'
import { useToast } from './lib/toast'
import { useAuth } from './lib/auth'
import { navigate, rememberReturn } from './lib/router'
import { registerWorkspace, takeStash, type Opened, type Snapshot } from './lib/snapshot'
import { loadDraft, saveDraft } from './lib/draft'
import { looksLikeText, nothingFound, overLimitNote } from './lib/inputChecks'
import { ORIGINAL_LIMIT, saveBrief, updateBrief, getBriefStatus, setBriefStatus, type BriefStatus } from './lib/briefs'
import StatusPicker from './components/StatusPicker'
import { addClient, emptyClient, getClient, listClients, type Client } from './lib/clients'
import { authMessage, itemProblem } from './lib/validate'
import { ITEM_SUGGESTIONS } from './lib/itemWords'
import { FIELD_OPTIONS, isPicked, pickOption } from './lib/fieldOptions'
import { aiStatus, type AiFix, type AiStatus, type AiSuggestion } from './lib/ai'
import { AiPolish, AiReview, AiReviewTeaser } from './components/AiPanels'

const STEPS = ['Paste', 'Review', 'Brief', 'Ask', 'Update']
// Every sample a first-time visitor can try, in one place: the paste screen and the demo both list them.
// The demo opens on the salon one, which has something in every column (Confirmed, Unclear and Missing).
const HINGLISH_SAMPLE = HINDI_KEY.find(k => k.id === 'hl-bakery')?.text ?? ''
const ALL_SAMPLES: [string, string][] = [
  ['Salon website', SAMPLES['Salon website']],
  ['Vague request', SAMPLES['Vague request']],
  ['Podcast logo', SAMPLES['Podcast logo']],
  ...(HINGLISH_SAMPLE ? [['Hinglish message', HINGLISH_SAMPLE] as [string, string]] : []),
  ['WhatsApp conversation', SAMPLE_THREAD],
]
const DEMO_FIRST = SAMPLES['Salon website']
// Forward buttons name the outcome, not the technology.
const NEXT: Record<number, string> = { 1: 'Build my brief', 2: 'Get my questions', 3: 'Paste the client’s reply' }
const LIMIT = 3000
// A whole conversation (pasted or uploaded) is longer than one message.
const REQUEST_LIMIT = 12000

// Status is never colour alone: each has its own icon shape and its word.
export const STATUS: Record<Label, { word: string; Icon: (p: { className?: string }) => JSX.Element; tone: string; group: string; help: string }> = {
  confirmed: { word: 'Confirmed', Icon: IconConfirmed, tone: 'text-accent', group: 'Confirmed by the client', help: 'Stated clearly, in the client’s words' },
  unclear: { word: 'Unclear', Icon: IconUnclear, tone: 'text-slate', group: 'Needs confirming', help: 'Mentioned, but too vague to build from' },
  missing: { word: 'Missing', Icon: IconMissing, tone: 'text-muted', group: 'Not yet stated', help: 'Never mentioned. Needs your answer' },
}
const LABELS = ['confirmed', 'unclear', 'missing'] as const

export function StatusLabel({ label }: { label: Label }) {
  const { word, Icon, tone } = STATUS[label]
  return <span className="quiet-label"><Icon className={`size-4 ${tone}`} />{word}</span>
}

const DECISION_KEYS = DECISIONS.map(d => d.key)
// Shown beside a finding that a Hindi (Devanagari) or Hinglish (Hindi in Latin letters) rule made.
const LANG_NAME = { hindi: 'Hindi', hinglish: 'Hinglish' } as const
const confirmedCount = (list: Finding[]) => list.filter(f => f.label === 'confirmed' && DECISION_KEYS.includes(f.key)).length
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const SHORTCUT = IS_MAC ? '⌘ + Enter' : 'Ctrl + Enter'
const isSubmitKey = (e: KeyboardEvent) => e.key === 'Enter' && (e.ctrlKey || e.metaKey)
const GUIDE_KEY = 'briefready-guide-seen'
const guideSeen = () => { try { return !!localStorage.getItem(GUIDE_KEY) } catch { return true } }
const pad = (n: number) => String(n).padStart(2, '0')

// Marks every cited phrase with a thin underline and a small reference number that links to its finding.
function renderHighlights(text: string, found: Finding[], refs: Map<string, number>, onRef: (key: string) => void) {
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
    if (!k) return p
    const nums = k.keys.map(key => refs.get(key)).filter((n): n is number => !!n)
    const label = `${k.names.join(', ')}: ${STATUS[k.label].word}`
    return (
      <span key={i} className="hl-wrap">
        <mark data-keys={k.keys.join(' ')} title={label} className={`hl hl-${k.label}`}>{p}</mark>
        {nums.length > 0 && <button type="button" className="ref" aria-label={`Go to finding ${nums.join(' and ')}, ${label}`} onClick={() => onRef(k.keys[0])}>{nums.join(',')}</button>}
      </span>
    )
  })
}

// The client's message as tappable words: one tap picks a word, more taps grow the phrase. Known phrases stay underlined.
function WordPicker({ text, words, found, picked, onTap }: { text: string; words: { start: number; end: number }[]; found: Finding[]; picked: Pick; onTap: (i: number) => void }) {
  const spans: [number, number][] = []
  for (const f of found) for (const q of [f.quote, ...(f.also ?? [])]) { if (!q || f.fromReply) continue; const i = text.indexOf(q); if (i >= 0) spans.push([i, i + q.length]) }
  const out: ReactNode[] = []
  let at = 0
  words.forEach((w, i) => {
    if (w.start > at) out.push(text.slice(at, w.start))
    const on = !!picked && i >= picked.a && i <= picked.b
    const known = spans.some(([a, b]) => w.start >= a && w.end <= b)
    out.push(<span key={i} role="button" tabIndex={0} aria-pressed={on} onClick={() => onTap(i)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(i) } }}
      className={`pick-word${on ? ' on' : ''}${known ? ' known' : ''}`}>{text.slice(w.start, w.end)}</span>)
    at = w.end
  })
  if (at < text.length) out.push(text.slice(at))
  return <p data-testid="word-picker" className="pick-text my-4 max-h-72 overflow-y-auto whitespace-pre-wrap border border-line bg-surface p-4 text-[17px] leading-[2]">{out}</p>
}

// demo: for visitors who are not signed in. It opens on a sample message, and skips AI and saving.
export default function Workspace({ active, demo = false }: { active: boolean; demo?: boolean }) {
  const notify = useToast()
  const { configured, user } = useAuth()
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [input, setInput] = useState('')
  const [text, setText] = useState('')
  const [found, setFound] = useState<Finding[]>([])
  const [edits, setEdits] = useState<Record<string, string>>({})
  const [items, setItems] = useState<Item[]>([])
  const [draft, setDraft] = useState('')
  const [chat, setChat] = useState(false)
  const [reply, setReply] = useState('')
  const [changes, setChanges] = useState<Change[] | null>(null)
  const [progress, setProgress] = useState<{ before: number; after: number; of: number } | null>(null)
  const [pick, setPick] = useState('pages')
  const [note, setNote] = useState('')
  const [itemErr, setItemErr] = useState('')
  const [burst, setBurst] = useState(0)
  const [qEdits, setQEdits] = useState<Record<string, string>>({})
  const [qOff, setQOff] = useState<Record<string, boolean>>({})
  const [conflicts, setConflicts] = useState<{ key: string; name: string; yours: string; client: string }[]>([])
  const [justPasted, setJustPasted] = useState(false)
  const [guide, setGuide] = useState(() => !guideSeen())
  const [saving, setSaving] = useState<'closed' | 'open' | 'busy'>('closed')
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { if (savedAt == null) return; const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [savedAt])
  const [saveTitle, setSaveTitle] = useState('')
  // Client picker on the save form. null: clients are not available, so the picker is hidden.
  const [saveClients, setSaveClients] = useState<Client[] | null>(null)
  const [saveClient, setSaveClient] = useState('')
  const [newClientName, setNewClientName] = useState('')
  // The saved brief that is open, and its client. The client's name and email are only used here in the browser
  // (message greeting, email link, printed copy) and are never sent to the AI.
  const [opened, setOpened] = useState<Opened | null>(null)
  const [openedClient, setOpenedClient] = useState<Client | null>(null)
  const [ai, setAi] = useState<AiStatus | null>(null)
  const [aiKeys, setAiKeys] = useState<string[]>([])
  const [aiPrev, setAiPrev] = useState<Record<string, Finding>>({})
  // The AI's ideas for open items (answers to propose, a question to send), from the last second opinion.
  const [aiFix, setAiFix] = useState<Record<string, AiFix>>({})
  // What each brief field held before an AI idea was accepted into it (null: nothing typed yet), so Undo can put it back.
  const [pickPrev, setPickPrev] = useState<Record<string, string | null>>({})
  // What an Ask-step question said before AI wording / options were put into it (null: it was the default), so Undo can put it back.
  const [qPrev, setQPrev] = useState<Record<string, { text: string | null; off: boolean | undefined }>>({})
  // Set when the pasted text is a conversation (WhatsApp, email thread); null for a single message.
  const [thread, setThread] = useState<ThreadResult | null>(null)
  const nextId = useRef(0)
  const restored = useRef(false)
  const savingNow = useRef(false)
  const lastReply = useRef('')
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  const messageBox = useRef<HTMLParagraphElement>(null)
  const [picked, setPicked] = useState<Pick>(null)
  const [pickErr, setPickErr] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const checkBtn = useRef<HTMLButtonElement>(null)
  const lastCount = useRef(0)
  const idle = useIdle(3000)
  const hasResult = found.length > 0
  const goRef = useRef<(i: number) => void>(() => {})
  const stableGo = useRef((i: number) => goRef.current(i)).current

  // Each step replaces the content on screen, so move focus to its heading; keyboard and screen-reader users land on the new step.
  useEffect(() => { if (first.current) { first.current = false; return } heading.current?.focus({ preventScroll: true }) }, [step])
  const wasActive = useRef(active)
  useEffect(() => { if (active && !wasActive.current) heading.current?.focus({ preventScroll: true }); wasActive.current = active }, [active])

  // The brief box shows the client's words, or stays empty with a "To be confirmed" placeholder that vanishes as you type.
  // Anything the user types is theirs, never the client's: it is marked "Added by you" on screen and in every export.
  const shownField = (f: Finding) => edits[f.key] ?? clientWords(f)
  const src = (f: Finding) => fieldSource(f, edits[f.key])
  const byYou = (key: string) => { const f = found.find(x => x.key === key); return !!f && src(f).source === 'you' }
  function resetField(key: string) { setEdits(e => { const n = { ...e }; delete n[key]; return n }) }
  const conflictText = Object.fromEntries(openConflicts(thread?.conflicts ?? []).map(c => [c.key, conflictQuestion(c, thread!.messages)]))
  const ranked = rankQuestions(found, 8, conflictText)
  const hidden = rankQuestions(found, 99, conflictText).length - ranked.length
  // Which message a quote came from, for conversations.
  const fromMsg = (key: string, quote: string) => thread?.sources[key]?.find(x => x.quote === quote)?.n
  const msgName = (n: number) => messageLabel(thread?.messages.find(m => m.n === n), n)
  const authors = [...new Set((thread?.messages ?? []).map(m => m.author).filter(Boolean))]
  // Re-run the merge counting only the chosen people's messages as the client's words.
  function countAuthors(list: string[]) {
    const r = analyzeThread(text, list)
    lastCount.current = confirmedCount(r.findings)
    setThread(r); setFound(r.findings); setAiKeys([]); setAiPrev({}); setAiFix({})
  }
  function pickSide(c: Conflict, o: Source) {
    setFound(fs => resolveConflict(fs, c, o))
    setThread(t => t && { ...t, conflicts: choose(t.conflicts, c, o) })
    notify(`${c.name} set to “${o.quote}”`)
  }
  const fileInput = useRef<HTMLInputElement>(null)
  async function uploadChat(file: File | undefined) {
    if (!file) return
    try {
      const t = await readChatFile(file)
      if (!t.trim()) { setNote('That file is empty.'); return }
      if (!looksLikeText(t)) { setNote(`“${file.name}” is not a chat or email text file. Upload the .txt or .zip from WhatsApp “Export chat”, or a saved email.`); return }
      setInput(t.slice(0, REQUEST_LIMIT)); setNote(`Loaded “${file.name}”. ${overLimitNote(t.length, REQUEST_LIMIT)} Check it, then press Check this request.`.replace('  ', ' ')); afterPaste(t)
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'That file could not be read.')
    } finally { if (fileInput.current) fileInput.current.value = '' }
  }
  const qText = (q: { key: string; text: string }) => qEdits[q.key] ?? q.text
  // A question whose field you filled in yourself starts unticked; you can still tick it to ask anyway.
  const isOff = (key: string) => qOff[key] ?? byYou(key)
  const asked = ranked.filter(q => !isOff(q.key))
  const message = formatMessage(asked.map(qText).filter(t => t.trim()), chat ? 'chat' : 'email', openedClient?.name)
  // One-click WhatsApp reply: the top questions, greeting in the client's language (English or Hinglish).
  const replyLang = replyLanguage(text, found.map(f => f.lang))
  const replyAll = asked.map(qText).filter(t => t.trim())
  const reply2client = whatsappReply(replyAll, replyLang, openedClient?.name)
  const [replyCopied, setReplyCopied] = useState(false)
  useEffect(() => { setReplyCopied(false) }, [reply2client])
  async function copyReply() {
    if (!reply2client) return
    try {
      await navigator.clipboard.writeText(reply2client)
      setReplyCopied(true)
      const extra = replyAll.length > REPLY_MAX ? ` with the top ${REPLY_MAX} questions` : ''
      notify(`Reply copied${extra}. Paste it into WhatsApp.`)
    } catch { setNote('Copy failed. Select the text and copy it with Ctrl + C.') }
  }
  const replyButtons = reply2client ? <div className="flex flex-wrap items-center gap-3" data-testid="copy-reply">
    <button type="button" className="btn" onClick={copyReply} aria-describedby="reply-lang">
      {replyCopied ? <IconTick className="size-4" /> : <IconChat className="size-4" />}{replyCopied ? 'Copied! Paste it in WhatsApp' : 'Copy reply to client'}
    </button>
    <a className="btn" href={whatsappLink(reply2client)} target="_blank" rel="noopener noreferrer">Open in WhatsApp<span className="sr-only"> (opens in a new tab)</span></a>
    <span id="reply-lang" className="text-[14px] text-muted">{replyLang === 'hinglish' ? 'Friendly WhatsApp message in Hinglish' : 'Friendly WhatsApp message'}, {replyAll.length > REPLY_MAX ? `sends the top ${REPLY_MAX} of your ${replyAll.length} questions` : `sends ${replyAll.length === 1 ? 'your question' : `all ${replyAll.length} questions`}`}</span>
  </div> : null
  // Style is not one of the 13 decisions, so an absent style is not a gap worth showing
  const shown = found.filter(f => !(f.key === 'style' && f.label === 'missing'))
  const openNames = shown.filter(f => f.label !== 'confirmed' && f.key !== 'deliverable').map(f => f.name)
  const total = DECISION_KEYS.length
  const done = confirmedCount(found)
  const openCount = total - done
  // Findings grouped by status, most important first inside each group. Their order gives the reference numbers.
  const rank = new Map(ranked.map((q, i) => [q.key, i]))
  const grouped = LABELS.map(l => ({ label: l, list: shown.filter(f => f.label === l).sort((a, b) => (rank.get(a.key) ?? 99) - (rank.get(b.key) ?? 99)) }))
  const refs = new Map(grouped.flatMap(g => g.list).map((f, i) => [f.key, i + 1]))

  // Is AI assist switched on for this site? (Only asks our own server; sends no text.)
  useEffect(() => { if (!demo) aiStatus().then(setAi) }, [demo])
  // Accepting an AI suggestion: its quote was already checked against the message, so it is the client's own words.
  function acceptAi(s: AiSuggestion) {
    setFound(fs => fs.map(f => f.key === s.key ? { ...f, label: s.to, quote: s.quote, also: undefined, fromReply: false, lang: undefined } : f))
    setAiKeys(k => [...k, s.key])
    setAiPrev(p => (p[s.key] ? p : { ...p, [s.key]: found.find(f => f.key === s.key)! }))
    notify(`${s.name} updated from the AI suggestion`)
  }
  // Undo an accepted AI suggestion: put the earlier finding back.
  function undoAi(key: string) {
    const prev = aiPrev[key]
    if (!prev) return
    setFound(fs => fs.map(f => (f.key === key ? prev : f)))
    setAiKeys(k => k.filter(x => x !== key))
    setAiPrev(p => { const n = { ...p }; delete n[key]; return n })
    notify(`${prev.name} restored`)
  }  // The AI's fix ideas. Picking an answer fills the brief as the user's own choice ("Added by you"), never as the client's words.
  const pickAiOption = (key: string, option: string, onlyAdd = false) => {
    const f = found.find(x => x.key === key)
    if (!f) return
    const multi = !!FIELD_OPTIONS[key]?.multi
    if (onlyAdd && aiPicked(key, option)) return
    const next = pickOption(edits[key] ?? clientWords(f), option, multi)
    if (onlyAdd) setPickPrev(p => (key in p ? p : { ...p, [key]: edits[key] ?? null }))
    setEdits(e => ({ ...e, [key]: next }))
    notify(next ? `${f.name} set to “${next}” in your brief, as your own choice` : `${f.name} cleared`)
  }
  const aiPicked = (key: string, option: string) => { const f = found.find(x => x.key === key); return !!f && edits[key] !== undefined && isPicked(edits[key], option, !!FIELD_OPTIONS[key]?.multi) }
  const applyAiQuestion = (key: string, q: string) => {
    const name = found.find(x => x.key === key)?.name ?? 'Question'
    if (!rank.has(key)) { copy(q, `${name} question`); return }
    setQuestionText(key, q)
    notify(`${name} question updated on the Ask step`)
  }
  // Put new text into an Ask-step question, remembering what it held so Undo works (only the first change is remembered).
  const setQuestionText = (key: string, q: string) => {
    setQPrev(p => (key in p ? p : { ...p, [key]: { text: qEdits[key] ?? null, off: qOff[key] } }))
    setQEdits(e => ({ ...e, [key]: q })); setQOff(o => ({ ...o, [key]: false }))
  }
  const undoQuestion = (key: string) => {
    const prev = qPrev[key]
    if (!prev) return
    setQEdits(e => { const n = { ...e }; if (prev.text === null) delete n[key]; else n[key] = prev.text; return n })
    setQOff(o => { const n = { ...o }; if (prev.off === undefined) delete n[key]; else n[key] = prev.off; return n })
    setQPrev(p => { const n = { ...p }; delete n[key]; return n })
    notify(`${found.find(x => x.key === key)?.name ?? 'Question'} put back as it was`)
  }
  // Undo an accepted AI idea: the brief field goes back to what it held before.
  function undoPick(key: string) {
    if (!(key in pickPrev)) return
    const prev = pickPrev[key]
    setEdits(e => { const n = { ...e }; if (prev === null) delete n[key]; else n[key] = prev; return n })
    setPickPrev(p => { const n = { ...p }; delete n[key]; return n })
    notify(`${found.find(x => x.key === key)?.name ?? 'Field'} put back as it was`)
  }
  const aiActions = { onFixes: (list: AiFix[]) => { setAiFix(Object.fromEntries(list.map(x => [x.key, x]))); setPickPrev({}); setQPrev({}) }, onPick: (key: string, o: string) => pickAiOption(key, o, true), onUndoPick: undoPick }
  // Offer the AI's options to the client inside the question: “… For example: 2 rounds, 3 rounds or 4 rounds.”
  const withOptions = (q: string, opts: string[]) => `${q.trim()} For example: ${opts.length > 1 ? `${opts.slice(0, -1).join(', ')} or ${opts[opts.length - 1]}` : opts[0]}.`


  // New Confirmed findings (after Check, a manual confirm or a client reply) join the checklist; the user's edits stay.
  useEffect(() => { setItems(prev => mergeChecklist(prev, found, edits)) }, [found, edits])

  // Celebrate once when the last key decision becomes Confirmed.
  useEffect(() => {
    const n = confirmedCount(found)
    if (hasResult && n === total && lastCount.current < total) {
      setBurst(Date.now())
      notify('Every key decision is confirmed. Ready to quote!')
    }
    lastCount.current = n
  }, [found, hasResult, total, notify])

  // Other screens (My briefs, Google sign-in, the landing page) can read or load the current work.
  const snapshot = (): Snapshot => ({ v: 1, found, edits, items, removed: [], qEdits, qOff, chat })
  function load(s: Snapshot, original: string, at = 2, from: Opened | null = null, upTo = 4) {
    setOpened(from); setSavedAt(null)
    lastCount.current = confirmedCount(s.found)
    setText(original); setInput(original); setFound(s.found); setEdits(s.edits ?? {}); setItems(s.items ?? [])
    setQEdits(s.qEdits ?? {}); setQOff(s.qOff ?? {}); setChat(!!s.chat); setThread(null); setConflicts([]); setChanges(null); setProgress(null); setReply('')
    setReached(Math.max(upTo, at)); setNote(''); setStep(at); lastReply.current = ''
  }
  // A blank start for one client: nothing pasted yet, and the save form will already have this client chosen.
  function startNew(clientId: string) {
    load({ v: 1, found: [], edits: {}, items: [], removed: [], qEdits: {}, qOff: {}, chat: false }, '', 0, { title: '', clientId }, 0)
    setSaving('closed'); setSaveClient(clientId)
  }
  const latest = useRef({ snapshot, load, text, input, step, hasResult, check: (_: string) => {} })
  latest.current = { snapshot, load, text, input, step, hasResult, check }
  useEffect(() => {
    registerWorkspace({
      snapshot: () => { const l = latest.current; return l.hasResult || l.input ? { snap: l.snapshot(), text: l.text, input: l.input, step: l.step } : null },
      load: (s, t, at, o) => latest.current.load(s, t, at, o),
      startNew: id => startNew(id),
      example: () => { const t = Object.values(SAMPLES)[0]; setInput(t); latest.current.check(t) },
    })
    if (demo) { setInput(DEMO_FIRST); latest.current.check(DEMO_FIRST); return () => registerWorkspace(null) }
    const back = takeStash()
    if (back) { if (back.snap.found.length) load(back.snap, back.text, back.step || 2); setInput(back.input) }
    else {
      // After a refresh, pick up where the user was in this tab.
      const d = loadDraft()
      if (d?.snap.found.length) {
        load(d.snap, d.text, d.step, d.opened, d.reached)
        setInput(d.input); setThread(d.thread); setReply(d.reply); setChanges(d.changes)
      } else if (d?.input) setInput(d.input)
    }
    restored.current = true
    return () => registerWorkspace(null)
  }, [])

  // Keep the work for this tab, so a refresh does not lose it. The demo is a fixed sample, so it is not kept.
  useEffect(() => {
    if (demo || !restored.current) return
    saveDraft({ v: 1, snap: snapshot(), text, input, step, reached, thread, opened, reply, changes })
  }, [demo, found, edits, items, qEdits, qOff, chat, text, input, step, reached, thread, opened, reply, changes])

  // Look up the open brief's client (signed-in users only). A database without clients simply gives no name.
  const openedClientId = user ? opened?.clientId ?? null : null
  useEffect(() => {
    if (!openedClientId) { setOpenedClient(null); return }
    let live = true
    getClient(openedClientId).then(c => { if (live) setOpenedClient(c) }).catch(() => { if (live) setOpenedClient(null) })
    return () => { live = false }
  }, [openedClientId])

  const go = (i: number) => {
    if (demo && i < 1) { navigate('/'); return }
    setStep(i); setReached(r => Math.max(r, i)); setNote('')
    window.scrollTo(0, 0)
  }
  function check(t: string) {
    if (!t.trim()) { setNote('Paste the client’s message first, or choose a sample below.'); box.current?.focus(); return }
    if (!looksLikeText(t)) { setNote('That doesn’t look like a message: there are no words in it. Paste what the client wrote, or choose a sample below.'); box.current?.focus(); return }
    lastCount.current = 0; lastReply.current = ''
    // A conversation with several people starts by counting the first speaker as the client; the user can change it.
    let res = analyzeAny(t)
    const people = [...new Set(res.messages.map(m => m.author).filter(Boolean))]
    if (people.length > 1) res = analyzeThread(t, [people[0]])
    setThread(res.messages.length ? res : null)
    setText(t); setFound(res.findings); setEdits({}); setItems([]); setDraft(''); setQEdits({}); setQOff({}); setConflicts([]); setChanges(null); setProgress(null); setReply('')
    setJustPasted(false); setReached(1); setSaving('closed'); setSavedAt(null); setOpened(o => o && !o.title ? o : null); setAiKeys([]); setAiPrev({}); setAiFix({})
    go(1)
    // go() clears the status line, so say this after it.
    if (nothingFound(res.findings)) setNote('Nothing in this text matched a project detail, so everything shows as Missing. If this is not the client’s message, press Back and paste it again.')
  }
  const run = () => check(input)
  // Next and Back sit in the same spot on every step, so the second click of a double click would skip a whole step.
  // A click event's detail counts the clicks in a row (keyboard presses give 0), so only the first one moves.
  const step2 = (i: number, e?: { detail?: number }) => { if ((e?.detail ?? 0) > 1) return; go(i) }
  goRef.current = go
  useEffect(() => { publishNav({ step, reached, has: hasResult, go: stableGo }) }, [step, reached, hasResult, stableGo])
  function hideGuide() { if (guide) { setGuide(false); try { localStorage.setItem(GUIDE_KEY, '1') } catch { /* ignore */ } } }
  function onType(v: string) { setInput(v); if (v.trim()) hideGuide(); if (!v.trim()) setJustPasted(false); if (note) setNote('') }
  // After a real paste, move focus to the main button so Enter submits.
  function afterPaste(t: string) {
    hideGuide()
    if (t.trim().length >= 20) { setJustPasted(true); setTimeout(() => checkBtn.current?.focus(), 0) }
  }
  async function pasteClipboard() {
    try {
      const t = await navigator.clipboard.readText()
      if (!t.trim()) { setNote('Your clipboard is empty. Copy the client’s message first.'); return }
      setInput(t.slice(0, REQUEST_LIMIT)); setNote(overLimitNote(t.length, REQUEST_LIMIT)); afterPaste(t)
    } catch {
      setNote(`Your browser blocked clipboard access. Click in the box and press ${IS_MAC ? '⌘' : 'Ctrl'} + V instead.`)
      box.current?.focus()
    }
  }
  function pickSample(t: string) { setInput(t); hideGuide(); setNote(''); setTimeout(() => checkBtn.current?.focus(), 0) }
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
    const problem = itemProblem(draft, items.map(i => i.text)) ?? (items.length >= MAX_ITEMS ? `A checklist can hold ${MAX_ITEMS} items. Remove one to add another.` : null)
    if (problem) return setItemErr(problem)
    setItems([...items, { id: `u${nextId.current++}`, text: draft.trim().replace(/\s+/g, ' '), done: false }]); setDraft(''); setItemErr('')
  }
  function addSuggestion(t: string) {
    if (items.length >= MAX_ITEMS) return setItemErr(`A checklist can hold ${MAX_ITEMS} items. Remove one to add another.`)
    setItems(prev => prev.some(i => i.text.trim().toLowerCase() === t.toLowerCase()) ? prev : [...prev, { id: `u${nextId.current++}`, text: t, done: false }]); setItemErr('')
  }
  function removeItem(i: Item) {
    if (isLocked(i)) return
    setItems(items.filter(x => x.id !== i.id))
  }
  const pickWords = useMemo(() => splitWords(text), [text])
  function promote() {
    const quote = pickedText(text, pickWords, picked)
    if (!quote) return setNote('First tap some words in the client’s message below, then press Confirm selection.')
    const target = found.find(f => f.key === pick)
    const problem = target ? plausibleProblem(target.key, target.name, quote) : null
    if (problem) return setPickErr(problem)
    setFound(found.map(f => f.key === pick ? { ...f, label: 'confirmed', quote, fromReply: false, lang: undefined } : f))
    setNote(''); setPickErr(''); setPicked(null)
    notify('Marked as confirmed')
  }
  function update() {
    if (!reply.trim()) return setNote('Paste the client’s reply in the box first, or use the example reply.')
    // The same reply again would find nothing new and wipe the list of what it changed.
    if (reply.trim() === lastReply.current) return setNote('This reply is already in your brief. Paste the client’s next reply to update it again.')
    lastReply.current = reply.trim()
    // Same basis as the Review step: every item shown there, except an absent Style
    const basis = (fs: Finding[]) => fs.filter(f => !(f.key === 'style' && f.label === 'missing'))
    const nConf = (fs: Finding[]) => fs.filter(f => f.label === 'confirmed').length
    const before = nConf(found)
    const result = applyReply(found, reply)
    // Where you had typed your own text and the reply now gives the client's words, let the user choose.
    setConflicts(result.changes.filter(c => c.to === 'confirmed' && byYou(c.key)).map(c => ({ key: c.key, name: c.name, yours: (edits[c.key] ?? '').trim(), client: c.quote })))
    setFound(result.findings); setChanges(result.changes)
    setProgress({ before, after: nConf(result.findings), of: basis(result.findings).length })
    const n = result.changes.length
    if (n) { setNote(''); notify(`${n} open item${n === 1 ? '' : 's'} updated from the reply`) } else setNote('The reply did not answer any open item. Check it is the client’s answer to your questions.')
  }
  const smooth = () => (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth') as ScrollBehavior
  // A reference number in the original message: jump to its finding.
  function jumpTo(key: string) {
    const el = document.getElementById(`finding-${key}`)
    if (!el) return
    el.scrollIntoView({ block: 'center', behavior: smooth() }); el.focus({ preventScroll: true })
  }
  // A quote under a finding: scroll the original message to that phrase and outline it.
  function showProof(f: Finding, quote = f.quote) {
    const marks = Array.from(messageBox.current?.querySelectorAll<HTMLElement>(`mark[data-keys~="${f.key}"]`) ?? [])
    const mark = marks.find(m => m.textContent === quote) ?? marks[0]
    if (!mark) return setNote(f.fromReply ? `${f.name} was answered in the client’s reply.` : `${f.name} has no phrase in the message.`)
    messageBox.current?.scrollIntoView({ block: 'center', behavior: smooth() })
    mark.scrollIntoView({ block: 'nearest', behavior: smooth() })
    mark.classList.add('flash')
    setTimeout(() => mark.classList.remove('flash'), 1800)
    setNote(`Showing “${quote}” in the original message.`)
  }
  // A brief opened from My briefs is saved already: "Update" writes over it, so no second copy is made.
  const [status, setStatus] = useState<BriefStatus | null>(null)
  const [updating, setUpdating] = useState(false)
  const openedId = user ? opened?.id ?? null : null
  useEffect(() => {
    setStatus(null)
    if (!openedId) return
    let live = true
    getBriefStatus(openedId).then(s => { if (live) setStatus(s) }).catch(() => {})
    return () => { live = false }
  }, [openedId])
  async function updateOpened() {
    if (!openedId || savingNow.current) return
    savingNow.current = true; setUpdating(true)
    try {
      const { trimmed } = await updateBrief(openedId, snapshot(), text || null)
      setSavedAt(Date.now()); setNow(Date.now()); notify('Saved brief updated')
      if (trimmed) setNote(`Updated. Of the original text, only the first ${ORIGINAL_LIMIT.toLocaleString('en-IN')} characters were kept.`)
    } catch (e) { setNote(`Not saved. ${authMessage(e)}`) } finally { savingNow.current = false; setUpdating(false) }
  }
  async function changeStatus(s: BriefStatus) {
    if (!openedId) return
    const was = status; setStatus(s)
    try { await setBriefStatus(openedId, s) } catch { setStatus(was); setNote('Could not change the status. Check your connection and try again.') }
  }
  const savedBanner = openedId && opened ? <div data-testid="saved-brief-bar" className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line bg-tint px-4 py-3">
    <div className="min-w-0">
      <a href="#/account" className="link text-[14px]">← Back to My briefs</a>
      <p className="mt-1 truncate text-[17px] font-semibold text-heading" title={opened.title}>{opened.title}</p>
      <p role="status" className="text-[14px] text-muted">{savedAt != null ? `Saved ${savedAgo(savedAt, now)}` : 'Saved in My briefs. Changes you make here are not saved until you press Update.'}</p>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      {status && <StatusPicker value={status} title={opened.title} onChange={changeStatus} />}
      <button type="button" className="btn btn-primary" disabled={updating} aria-busy={updating} onClick={updateOpened}>{updating ? 'Updating…' : 'Update saved brief'}</button>
    </div>
  </div> : null

  async function save() {
    if (saveClient === 'new' && !newClientName.trim()) { setNote('Enter the new client’s name, or pick “No client”.'); document.getElementById('save-new-client')?.focus(); return }
    if (savingNow.current) return
    savingNow.current = true
    setSaving('busy')
    try {
      let clientId: string | null = saveClient && saveClient !== 'new' ? saveClient : null
      let clientName = saveClients?.find(c => c.id === clientId)?.name
      if (saveClient === 'new') {
        const c = await addClient({ ...emptyClient(), name: newClientName.slice(0, 120) })
        clientId = c.id; clientName = c.name
        setSaveClients(l => [...(l ?? []), c]); setSaveClient(c.id); setNewClientName('')
      }
      const { trimmed } = await saveBrief(saveTitle, snapshot(), text || null, clientId)
      setOpened({ title: saveTitle.trim().slice(0, 120) || 'Untitled brief', clientId })
      setSaving('closed'); setSavedAt(Date.now()); setNow(Date.now()); notify(clientName ? `Saved to My briefs, under ${clientName}` : 'Saved to My briefs')
      if (trimmed) setNote(`Saved. The brief is saved in full; of the original text, only the first ${ORIGINAL_LIMIT.toLocaleString('en-IN')} characters were kept.`)
    } catch (e) { setSaving('open'); setNote(`Not saved. ${authMessage(e)}`) } finally { savingNow.current = false }
  }
  function openSave() {
    const deliverable = found.find(f => f.key === 'deliverable' && f.label !== 'missing')?.quote
    setSaveTitle(opened?.title ? opened.title : deliverable ? `${deliverable.charAt(0).toUpperCase()}${deliverable.slice(1)} brief` : text.trim().slice(0, 48) || 'Untitled brief')
    setSaving('open')
    setNewClientName('')
    listClients().then(l => { setSaveClients(l); setSaveClient(c => { const want = opened?.clientId ?? c; return l.some(x => x.id === want) ? want! : '' }) }).catch(() => { setSaveClients(null); setSaveClient('') })
  }

  const saveBar = (compact: boolean) => <SaveBar configured={configured} signedIn={!!user} compact={compact} now={now} savedAt={savedAt}
    state={saving === 'busy' ? 'busy' : saving === 'open' ? 'open' : savedAt != null ? 'saved' : 'idle'} onSave={openSave} onSignIn={() => rememberReturn('/app')} />
  const statusLine = <p id="status" role="status" className="min-h-6 text-[15px] font-medium text-heading">{note}</p>
  const pageTitle = (title: string, sub?: string) => (
    <div>
      <h1 id="step-title" ref={heading} tabIndex={-1} className="text-[40px] outline-none sm:text-[52px]">{title}</h1>
      {sub && <p className="mt-3 max-w-[40rem] text-[17px] text-muted">{sub}</p>}
    </div>
  )

  // ---------- Paste: a calm, centred prompt ----------
  if (step === 0) return (
    <div hidden={!active} className={idle ? 'idle' : ''}>
      <section aria-labelledby="step-title" className="rise mx-auto flex w-full max-w-[820px] flex-col items-center px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
        <HeroArt className="w-full max-w-[120px] sm:max-w-[160px]" />
        <h1 id="step-title" ref={heading} tabIndex={-1} className="mt-4 text-center text-[36px] font-medium leading-[1.1] outline-none sm:text-[52px]">
          <span className="text-muted">Hello, what’s the client</span> asking for?
        </h1>
        {openedClient && !found.length && <p data-testid="new-for-client" className="mt-3 text-center text-[15px] text-muted">New brief for <strong className="font-semibold text-heading">{openedClient.name}</strong>. It will be saved under them.</p>}
        <div className="mt-8 w-full rounded-[24px] border border-line bg-surface p-3 shadow-[0_10px_40px_-12px_rgba(0,0,0,.18)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-heading">
          <label htmlFor="request" className="sr-only">Client’s message</label>
          <textarea id="request" ref={box} autoFocus={active} rows={6} maxLength={REQUEST_LIMIT} aria-describedby="request-count status" aria-keyshortcuts="Control+Enter Meta+Enter"
            className="block min-h-[150px] w-full resize-none bg-transparent p-3 text-[17px] leading-[1.7] text-ink outline-none"
            placeholder="Paste the client’s message, or a whole WhatsApp or email thread…"
            value={input} onChange={e => onType(e.target.value)} onPaste={e => { const t = e.clipboardData.getData('text'); afterPaste(t); const el = e.currentTarget; const n = overLimitNote(input.length - (el.selectionEnd - el.selectionStart) + t.length, REQUEST_LIMIT); if (n) setTimeout(() => setNote(n), 0) }}
            onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); run() } }} />
          <div className="flex flex-wrap items-center gap-2 px-1 pt-1">
            {typeof navigator.clipboard?.readText === 'function' &&
              <button type="button" onClick={pasteClipboard} className="btn btn-sm"><IconPaste className="size-4" />Paste from clipboard</button>}
            <button type="button" onClick={() => fileInput.current?.click()} className="btn btn-sm" title="WhatsApp “Export chat” file (.txt or .zip) or a saved email">Upload chat or email</button>
            <input ref={fileInput} type="file" accept={CHAT_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={e => uploadChat(e.target.files?.[0])} />
            {/* One row: tools on the left, the count and Check on the right. Ctrl/Cmd + Enter still checks (named in the tooltip). */}
            <span className="ml-auto flex items-center gap-2">
              <span id="request-count" className="px-1 text-[13px] tabular-nums text-muted">{input.length.toLocaleString()} / {REQUEST_LIMIT.toLocaleString()}</span>
              <ArrowButton ref={checkBtn} variant="primary" next onClick={run} disabled={!input.trim()} title={`Check this request (${SHORTCUT})`} className="min-h-11 px-6">Check this request</ArrowButton>
            </span>
          </div>
        </div>

        {/* Samples on one line; on a phone, two tidy rows (three, then two) */}
        <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-1" role="group" aria-label="Sample messages">
          <span className="text-[13px] text-muted sm:mr-0.5">Try a sample:</span>
          {[ALL_SAMPLES.slice(0, 3), ALL_SAMPLES.slice(3)].map((row, r) => (
            <div key={r} className="flex flex-wrap justify-center gap-1.5 sm:contents">
              {row.map(([n, s]) => {
                const btn = <button key={n} type="button" onClick={() => pickSample(s)} aria-pressed={input === s} aria-describedby={s === SAMPLE_THREAD ? 'thread-hint' : undefined} className={`btn btn-sm gap-1 !px-2.5 text-[13px] ${input === s ? '!border-heading !text-heading' : ''}`}>{n}</button>
                if (s !== SAMPLE_THREAD) return btn
                // Hint appears on hover, keyboard focus or tap; it stays in the page for screen readers.
                return <span key={n} className="group relative inline-flex">{btn}
                  <span id="thread-hint" data-testid="thread-hint" role="tooltip" className="pointer-events-none invisible absolute bottom-full right-0 z-20 mb-2 w-[260px] max-w-[calc(100vw-2rem)] rounded-[12px] border border-line bg-surface p-3 text-left text-[13px] leading-snug text-muted opacity-0 shadow-[0_10px_30px_-10px_rgba(0,0,0,.25)] transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 sm:left-1/2 sm:right-auto sm:-translate-x-1/2">Paste a whole WhatsApp or email thread: we spot changes and conflicts, like a budget that changed.</span>
                </span>
              })}
            </div>
          ))}
        </div>
        <div className="mt-4 text-center">{statusLine}</div>
        {guide && <aside aria-labelledby="first-run" className="mt-2 w-full glass rounded-[20px] border border-line p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="first-run" className="text-[18px] font-semibold">New here? It takes three steps</h2>
            <button type="button" onClick={hideGuide} className="btn btn-ghost btn-sm -mr-2 -mt-1 shrink-0">Got it</button>
          </div>
          <ol className="mt-3 grid gap-3 text-[15px] sm:grid-cols-3">
            {[
              ['Paste', 'Drop in an email, a chat or a whole WhatsApp thread. No message handy? Pick a sample above.'],
              ['Review', 'Each decision is marked Confirmed, Unclear or Missing, with the client’s exact words as proof.'],
              ['Send', 'Get an editable brief and the questions to ask, most important first. Paste their reply to update it.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-[12px] font-semibold text-on-primary">{i + 1}</span>
                <span><b className="font-semibold text-heading">{t}.</b> <span className="text-muted">{d}</span></span>
              </li>
            ))}
          </ol>
        </aside>}
      </section>
    </div>
  )

  const exportButtons = <>
    <button className="btn" onClick={download}><IconDownload className="size-4" />Download .md</button>
    <button className="btn" onClick={() => window.print()}><IconPrint className="size-4" />Print / PDF</button>
  </>

  let body: ReactNode = null
  let title = ''
  let sub = ''

  if (step === 1) {
    // Count the same findings the Confirmed / Unclear / Missing figures below show, so the numbers add up
    title = openCount ? `${shown.filter(f => f.label !== 'confirmed').length} of ${shown.length} items still need an answer.` : `All ${total} decisions are confirmed.`
    sub = openCount ? 'Confirmed means the client said it clearly, Unclear means too vague to build from, Missing means never said. Every quote is the client’s exact words.' : 'The client answered everything. Build the brief and get started.'
    body = <>
      {/* Three rounded boxes, one per answer type */}
      <dl className="grid grid-cols-3 gap-2 sm:gap-4">
        {LABELS.map(l => (
          <div key={l} className="box min-w-0 px-2.5 py-4 sm:px-6 sm:py-5">
            <dt className="max-sm:[&_.quiet-label]:gap-1 max-sm:[&_.quiet-label]:text-[10px] max-sm:[&_.quiet-label]:tracking-[0.02em] max-sm:[&_svg]:size-3.5"><StatusLabel label={l} /></dt>
            <dd className="figure mt-3 text-[44px] font-light leading-none sm:text-[56px]">{shown.filter(f => f.label === l).length}</dd>
          </div>
        ))}
      </dl>
      {thread && <section aria-labelledby="thread-title" className="panel">
        <h2 id="thread-title" className="text-[24px]">Conversation of {thread.messages.length} messages</h2>
        <p className="mt-2 text-[15px] text-muted">Each message was checked on its own, then merged. Every quote below names the message it came from.</p>
        {authors.length > 1 && <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Whose messages are the client’s">
          <span className="text-[15px]">Client’s messages:</span>
          {authors.map(a => {
            const on = thread.counted.length === 0 || thread.counted.includes(a)
            return <button key={a} type="button" aria-pressed={on} className={`btn btn-sm ${on ? '!border-heading !text-heading' : ''}`}
              onClick={() => { const cur = thread.counted.length ? thread.counted : authors; const next = on ? cur.filter(x => x !== a) : [...cur, a]; if (next.length) countAuthors(next.length === authors.length ? [] : next) }}>
              {on && <IconTick className="size-4" />}{a}</button>
          })}
        </div>}
        {thread.conflicts.length > 0 && <div className="mt-6 space-y-5">
          <h3 className="text-[18px] font-semibold text-heading">{thread.conflicts.length === 1 ? 'One decision changed' : `${thread.conflicts.length} decisions changed`} during the conversation</h3>
          {thread.conflicts.map(c => {
            const latest = c.options[c.options.length - 1]
            return (
              <div key={c.key} className="border-l-2 border-accent pl-4">
                <p className="font-semibold text-heading">{c.name}</p>
                <p className="text-[15px] text-muted">{c.chosen
                  ? (c.chosen === latest ? 'The latest statement is used. You can switch back.' : 'You picked an earlier statement.')
                  : 'The latest statement was only a “maybe”, so it is still open. Pick one, or ask the client.'}</p>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {c.options.map(o => {
                    const inUse = c.chosen?.quote === o.quote && c.chosen?.n === o.n
                    return (
                      <li key={o.n + o.quote} className={`rounded-[12px] border p-3 ${inUse ? 'border-heading' : 'border-line'}`}>
                        <p className="text-[13px] font-medium uppercase tracking-[0.06em] text-muted">{inUse ? 'In use' : c.chosen ? 'Replaced' : o.label === 'confirmed' ? 'Said' : 'Said with a maybe'}</p>
                        <p className={`mt-1 text-[17px] ${!inUse && c.chosen ? 'text-muted line-through decoration-1' : ''}`}>“{o.quote}”</p>
                        <p className="text-[13px] text-muted">{msgName(o.n)}{o === latest ? ' (latest)' : ''}</p>
                        {!inUse && <button type="button" className="btn btn-sm mt-2" onClick={() => pickSide(c, o)}>{c.chosen ? 'Use this instead' : 'Use this'}<span className="sr-only">: “{o.quote}” for {c.name}</span></button>}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )
          })}
        </div>}
      </section>}
      {text && <section aria-labelledby="orig-title" className="panel">
        <h2 id="orig-title" className="text-[24px]">{thread ? 'Original conversation' : 'Original message'}</h2>
        <p ref={messageBox} className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap text-[17px] leading-[1.9]">{renderHighlights(text, found, refs, jumpTo)}</p>
      </section>}
      {grouped.filter(g => g.list.length).map(g => (
        <section key={g.label} aria-labelledby={`group-${g.label}`} className="box px-4 pb-1 pt-4 sm:px-6 sm:pt-5" data-testid="finding-group">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
            <h2 id={`group-${g.label}`} className="text-[24px]">{STATUS[g.label].word} <span className="font-sans text-[16px] font-normal text-muted">({g.list.length})</span></h2>
            <p className="text-[14px] text-muted">{STATUS[g.label].help}.</p>
          </div>
          <ol className={`[&>li:first-child]:border-t-0 ${g.label === 'missing' ? 'grid sm:grid-cols-2 sm:gap-x-10 sm:[&>li:nth-child(2)]:border-t-0' : ''}`}>
            {g.list.map(f => (
              <li key={f.key} id={`finding-${f.key}`} tabIndex={-1} className="row-hov grid grid-cols-[40px_1fr] gap-3 border-t border-line py-4 outline-none">
                <span className="pt-0.5 text-[13px] font-semibold text-muted tabular-nums">{pad(refs.get(f.key) ?? 0)}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <b className="font-semibold text-heading">{f.name}</b>
                    {aiKeys.includes(f.key) && <span className="quiet-label"><IconSpark className="size-3.5 text-accent" />Accepted from AI<button type="button" onClick={() => undoAi(f.key)} className="link inline-flex min-h-6 items-center text-[13px] font-medium normal-case tracking-normal">Undo</button></span>}
                    {f.lang && f.label !== 'missing' && <span className="quiet-label" title={`Found by a ${LANG_NAME[f.lang]} rule. The quote is the client’s own words.`}>{LANG_NAME[f.lang]} rule</span>}
                    <span className="sr-only">{STATUS[f.label].word}</span>
                  </div>
                  {f.label === 'missing'
                    ? <p className="text-[15px] text-muted">Needs your answer</p>
                    : <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[16px]">
                        {[f.quote, ...(f.also ?? [])].map(q => (
                          <button key={q} type="button" onClick={() => showProof(f, q)} aria-label={`Show “${q}” in the original message`}
                            className="quote-hov -mx-1 cursor-pointer rounded-[6px] px-1 text-left text-ink underline decoration-line underline-offset-4 hover:decoration-accent">
                            <span aria-hidden="true" className="mr-1 text-muted">↳</span>“{q}”
                            {fromMsg(f.key, q) && <span className="ml-1.5 text-[13px] text-muted no-underline">({msgName(fromMsg(f.key, q)!)})</span>}
                          </button>
                        ))}
                      </p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <details className="border-t border-line pt-4">
        <summary className="cursor-pointer font-medium text-heading">Did we miss something?</summary>
        <p className="my-2 text-[15px] text-muted">Tap the words in the client’s message (tap more to add, tap again to remove), choose what they answer, then confirm.</p>
        {text && <WordPicker text={text} words={pickWords} found={found} picked={picked} onTap={i => { setPickErr(''); setPicked(p => tapWord(p, i)) }} />}
        <div className="flex flex-wrap gap-2">
          <Select variant="pill" aria-label="What the selected words answer" value={pick} onChange={v => { setPickErr(''); setPick(v) }} options={found.map(f => ({ value: f.key, label: f.name }))} />
          <button className="btn" onClick={promote}>Confirm selection</button>
        </div>
        {pickErr && <p role="alert" className="mt-2 text-[15px] font-medium text-heading">{pickErr}</p>}
      </details>
    </>
  }

  if (step === 2) {
    title = 'Your project brief'
    sub = 'Only the client’s own words are filled in. Type over anything to change it, or tap a suggestion under a field to fill it.'
    body = <>
      {LABELS.map(l => {
        const list = found.filter(f => f.label === l)
        if (!list.length) return null
        return (
          <section key={l} aria-labelledby={`brief-${l}`} className="box px-4 pb-6 pt-4 sm:px-6 sm:pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
              <h2 id={`brief-${l}`} className="text-[24px]">{STATUS[l].group} <span className="font-sans text-[16px] font-normal text-muted">({list.length})</span></h2>
              <StatusLabel label={l} />
            </div>
            <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2">{list.map(f => {
              const s = src(f)
              const client = clientWords(f)
              return <div key={f.key}>
                <label htmlFor={`field-${f.key}`} className="flex flex-wrap items-baseline justify-between gap-2 font-medium text-heading">
                  {f.name}{s.source === 'you' ? <span className="quiet-label"><span aria-hidden="true">✎</span>Added by you</span>
                    : aiKeys.includes(f.key) && <span className="quiet-label" title="You accepted this from the AI second opinion. The words are the client’s own."><IconSpark className="size-3.5 text-accent" />Found by AI</span>}
                </label>
                <input id={`field-${f.key}`} className={`field mt-2 ${s.source === 'open' ? 'border-dashed' : ''} ${s.source === 'you' ? '!border-heading' : ''}`} placeholder="To be confirmed" value={shownField(f)} onChange={e => setEdits({ ...edits, [f.key]: e.target.value })} />
                <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
                {FIELD_OPTIONS[f.key] && <div role="group" aria-label={`Options for ${f.name}`} className="contents">
                  {FIELD_OPTIONS[f.key].options.map(o => {
                    const multi = FIELD_OPTIONS[f.key].multi
                    const on = isPicked(shownField(f), o, multi)
                    return <button key={o} type="button" aria-pressed={on} onClick={() => setEdits(e => ({ ...e, [f.key]: pickOption(e[f.key] ?? clientWords(f), o, multi) }))}
                      className={`chip-hov inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[13px] transition-colors ${on ? 'border-heading bg-tint font-medium text-heading' : 'border-line text-muted hover:border-accent hover:text-heading'}`}>
                      {on && <IconTick className="size-3.5" />}{o}
                    </button>
                  })}
                </div>}
                {f.label !== 'confirmed' && aiFix[f.key]?.options.length > 0 && <div role="group" aria-label={`AI ideas for ${f.name}`} className="contents">
                  {aiFix[f.key].options.map(o => {
                    const on = aiPicked(f.key, o)
                    return <button key={o} type="button" aria-pressed={on} title="AI idea, not from the client" onClick={() => pickAiOption(f.key, o)}
                      className={`chip-hov inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-dashed px-2.5 text-[13px] transition-colors ${on ? 'border-heading bg-tint font-medium text-heading' : 'border-accent/60 text-muted hover:border-accent hover:text-heading'}`}>
                      {on ? <IconTick className="size-3.5" /> : <IconSpark className="size-3 text-accent" />}<span className="sr-only">AI idea: </span>{o}
                    </button>
                  })}
                </div>}
                </div>
                {s.source === 'you' && <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-muted">
                  <span>Not from the client{client && <> · client said “{client}”</>}</span>
                  <button type="button" className="link text-[13px]" onClick={() => resetField(f.key)}>{client ? 'Use the client’s words' : 'Clear'}</button>
                </p>}
              </div>
            })}</div>
          </section>
        )
      })}
      <section aria-labelledby="checklist-title" className="panel">
        <h2 id="checklist-title" className="flex flex-wrap items-baseline gap-x-3 text-[26px]">Deliverables checklist{items.length > 0 && <span role="status" className="text-[15px] font-medium text-muted">{doneCount(items)}</span>}</h2>
        <p className="mb-4 mt-1 text-[15px] text-muted">Items the client confirmed are locked, so the brief stays true to their words. Tick each one as you deliver it. Ticks show in Copy brief, Download .md and Print / PDF. Add, edit or remove your own.</p>
        {items.length ? <ul className="space-y-2">{items.map(i => <li key={i.id} className="flex items-center gap-3">
          <input type="checkbox" aria-label={`Done: ${i.text}`} checked={i.done} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, done: e.target.checked } : x))} />
          {isLocked(i) ? <>
            <p className={`field !p-2 flex-1 text-[15px] text-muted ${i.done ? 'line-through' : ''}`}>{i.text}</p>
            <span className="inline-flex size-[42px] shrink-0 items-center justify-center text-muted" title="Confirmed by the client, so it can’t be edited or removed" role="img" aria-label="Locked: confirmed by the client"><IconLock className="size-4" /></span>
          </> : <>
            <input className={`field !p-2 text-[15px] ${i.done ? 'line-through' : ''}`} aria-label="Checklist item" maxLength={200} value={i.text} onChange={e => setItems(items.map(x => x.id === i.id ? { ...x, text: e.target.value } : x))} />
            <button className="btn !px-3" aria-label={`Remove: ${i.text}`} onClick={() => removeItem(i)}><IconX className="size-4" /></button>
          </>}
        </li>)}</ul> : <p className="text-[15px] font-medium">Nothing confirmed yet. Add your own items below.</p>}
        <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); addItem() }}>
          <input className="field !p-2 text-[15px]" aria-label="New checklist item" maxLength={200} placeholder="Add an item" value={draft} aria-invalid={itemErr ? true : undefined} aria-describedby={itemErr ? 'item-err' : undefined} onChange={e => { setDraft(e.target.value); if (itemErr) setItemErr('') }} />
          <button className="btn" type="submit"><IconPlus className="size-4" />Add</button>
        </form>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Suggested items">
          {ITEM_SUGGESTIONS.filter(t => !items.some(i => i.text.trim().toLowerCase() === t.toLowerCase())).slice(0, 5).map(t => <button key={t} type="button" className="btn !min-h-0 !px-3 !py-1 text-[14px]" onClick={() => addSuggestion(t)}><IconPlus className="size-3.5" />{t}</button>)}
        </div>
        {itemErr && <p id="item-err" role="alert" className="mt-2 text-[15px] font-medium text-heading">{itemErr}</p>}
        {openNames.length > 0 && <p className="mt-4 text-[15px]"><b className="font-semibold">To be confirmed:</b> {openNames.join(', ')}</p>}
      </section>
      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={() => copy(toMarkdown(exportData()), 'Brief')}><IconCopy className="size-4" />Copy brief</button>
        {exportButtons}
      </div>
      {user && saving !== 'closed' && <form className="panel rise space-y-4" onSubmit={e => { e.preventDefault(); save() }}>
        <h2 className="text-[26px]">Save to my account</h2>
        <p className="text-[15px] text-muted">This will store this brief and the original request in your account. Nothing is sent until you press Save.</p>
        <div>
          <label htmlFor="save-title" className="font-medium">Title</label>
          <input id="save-title" className="field mt-1" maxLength={120} value={saveTitle} onChange={e => setSaveTitle(e.target.value)} />
        </div>
        {saveClients && <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="save-client" className="font-medium">Client<span className="font-normal text-muted"> · Optional</span></label>
            <Select id="save-client" className="mt-1" value={saveClient} onChange={setSaveClient}
              options={[{ value: '', label: 'No client' }, ...saveClients.map(c => ({ value: c.id, label: c.name })), { value: 'new', label: 'New client…' }]} />
          </div>
          {saveClient === 'new' && <div>
            <label htmlFor="save-new-client" className="font-medium">New client’s name</label>
            <input id="save-new-client" className="field mt-1" maxLength={120} autoComplete="off" value={newClientName} onChange={e => setNewClientName(e.target.value)} />
          </div>}
        </div>}
        {text.length > ORIGINAL_LIMIT && <p className="text-[14px] text-muted">This text is {text.length.toLocaleString('en-IN')} characters. The first {ORIGINAL_LIMIT.toLocaleString('en-IN')} will be saved with the brief.</p>}
        <div className="flex gap-2">
          <button type="submit" className="btn btn-primary" disabled={saving === 'busy'}>{saving === 'busy' ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn btn-ghost" onClick={() => setSaving('closed')}>Cancel</button>
        </div>
      </form>}
      {openedId ? null : saveBar(false)}
    </>
  }

  if (step === 3) {
    title = 'Questions to send'
    sub = 'Most important first. Edit the wording, untick what you don’t need, then copy the message.'
    body = ranked.length ? <div className="space-y-10 xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] xl:items-start xl:gap-12 xl:space-y-0">
      <ol className="border-t border-heading">{ranked.map((q, i) => (
        <li key={q.key} className={`grid grid-cols-[48px_1fr] gap-4 border-b border-line py-6 sm:grid-cols-[72px_1fr] ${isOff(q.key) ? 'opacity-100' : ''}`}>
          <span aria-hidden="true" className={`figure text-[28px] leading-none ${isOff(q.key) ? '!text-muted' : ''}`}>{pad(i + 1)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <input type="checkbox" id={`ask-${q.key}`} checked={!isOff(q.key)} onChange={e => setQOff({ ...qOff, [q.key]: !e.target.checked })} />
              <label htmlFor={`ask-${q.key}`} className="cursor-pointer font-semibold text-heading">{q.name}</label>
              <span className="quiet-label ml-auto">{isOff(q.key) ? 'Not asked · ' : ''}{q.priority} priority</span>
            </div>
            <AutoTextarea id={`q-${q.key}`} className="field mt-3 text-[16px]" rows={2} maxLength={300} aria-label={`Question ${i + 1}: ${q.name}`} value={qText(q)} onChange={e => setQEdits({ ...qEdits, [q.key]: e.target.value })} />
            {aiFix[q.key] && (aiFix[q.key].options.length > 0 || aiFix[q.key].ask) && <div className="mt-2 flex flex-wrap items-center gap-2 text-[14px]" role="group" aria-label={`AI options for ${q.name}`} data-testid="ai-question-options">
              <span className="quiet-label"><IconSpark className="size-3.5 text-accent" />AI</span>
              {aiFix[q.key].options.map(o => {
                const on = aiPicked(q.key, o)
                return <button key={o} type="button" aria-pressed={on} title="Fill in this answer yourself" onClick={() => pickAiOption(q.key, o)}
                  className={`chip-hov inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-dashed px-3 transition-colors ${on ? 'border-heading bg-tint font-medium text-heading' : 'border-accent/60 text-ink hover:border-accent'}`}>{on && <IconTick className="size-3.5" />}{o}</button>
              })}
              {aiFix[q.key].options.length > 1 && !qText(q).includes('For example:') && <button type="button" className="link text-[14px]" onClick={() => setQuestionText(q.key, withOptions(qText(q), aiFix[q.key].options))}>Offer these to the client<span className="sr-only"> for {q.name}</span></button>}
              {aiFix[q.key].ask && qText(q) !== aiFix[q.key].ask && <button type="button" className="link text-[14px]" onClick={() => applyAiQuestion(q.key, aiFix[q.key].ask)}>Use AI wording<span className="sr-only"> for {q.name}</span></button>}
              {q.key in pickPrev && <span className="quiet-label normal-case tracking-normal" data-testid="undo-pick"><IconTick className="size-3.5" />Added to your brief<button type="button" className="link ml-2 min-h-6 text-[14px]" onClick={() => undoPick(q.key)}>Undo<span className="sr-only"> adding the AI answer for {q.name}</span></button></span>}
              {q.key in qPrev && <span className="quiet-label normal-case tracking-normal" data-testid="undo-question"><IconTick className="size-3.5" />AI wording used<button type="button" className="link ml-2 min-h-6 text-[14px]" onClick={() => undoQuestion(q.key)}>Undo<span className="sr-only"> AI wording for {q.name}</span></button></span>}
            </div>}
            <p className="mt-2 text-[14px] text-muted">Affects {q.impact}</p>
            {byYou(q.key) && <p className="mt-1 text-[14px] text-muted"><span aria-hidden="true">✎ </span>You filled this in yourself (“{edits[q.key]?.trim()}”). {isOff(q.key) ? 'Tick it to ask the client anyway.' : 'You are asking the client anyway.'}</p>}
          </div>
        </li>
      ))}{hidden > 0 && <li className="py-4 text-[14px] text-muted" data-testid="hidden-questions">{hidden} lower-priority question{hidden === 1 ? '' : 's'} not shown. Answers to these can wait for a later message.</li>}</ol>
      <section aria-labelledby="msg-title" className="space-y-4 xl:sticky xl:top-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="msg-title" className="text-[30px]">Your message</h2>
          <div role="group" aria-label="Message format" className="inline-flex border border-field">
            {['Email', 'Chat'].map((n, i) => <button key={n} type="button" aria-pressed={chat === !!i} onClick={() => setChat(!!i)}
              className={`min-h-10 cursor-pointer px-5 text-[15px] font-medium ${chat === !!i ? 'bg-primary text-on-primary' : 'text-heading hover:bg-raised'}`}>{n}</button>)}
          </div>
        </div>
        {openedClient && asked.length > 0 && <p className="text-[15px] text-muted">
          {chat ? 'For' : 'To'} <b className="font-medium text-heading">{openedClient.name}</b>{!chat && openedClient.email && <> &lt;{openedClient.email}&gt;</>}
          {' · '}from your saved client. Only your browser uses these details; they are never sent to the AI.
        </p>}
        <div className="whitespace-pre-wrap border border-line bg-surface p-6 text-[16px] leading-[1.7]">{asked.length ? message : 'No questions selected. Tick at least one question to build the message.'}</div>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary min-h-12 px-7" disabled={!asked.length} onClick={() => copy(message, 'Message')}><IconCopy className="size-4" />Copy message</button>
          {!chat && openedClient?.email && asked.length > 0 && <a className="btn" href={mailtoLink(openedClient.email, message)}><IconMail className="size-4" />Open in email app</a>}
          {exportButtons}
        </div>
        {replyButtons}
        <AiPolish status={ai} questions={asked.map(qText).filter(t => t.trim())} format={chat ? 'chat' : 'email'} onCopy={d => copy(d, 'AI draft')} />
      </section>
    </div> : <div className="space-y-4"><p>Everything is confirmed. There is nothing left to ask.</p><div className="flex flex-wrap gap-3">{exportButtons}</div></div>
  }

  if (step === 4) {
    title = 'Paste the client’s reply'
    sub = 'We’ll update the brief and show exactly what changed.'
    body = <>
      <div>
        <label htmlFor="reply" className="sr-only">Client’s reply</label>
        <AutoTextarea id="reply" className="field min-h-44 !p-5 text-[17px] leading-[1.7]" rows={6} maxLength={LIMIT} aria-describedby="status" aria-keyshortcuts="Control+Enter Meta+Enter"
          value={reply} onChange={e => setReply(e.target.value)} onKeyDown={e => { if (isSubmitKey(e)) { e.preventDefault(); update() } }}
          onPaste={e => { const el = e.currentTarget; const n = overLimitNote(reply.length - (el.selectionEnd - el.selectionStart) + e.clipboardData.getData('text').length, LIMIT); if (n) setTimeout(() => setNote(n), 0) }} placeholder="Paste the client’s answer here…" />
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <ArrowButton variant={changes?.length ? 'secondary' : 'primary'} onClick={update}>Update my brief</ArrowButton>
        <button className="min-h-11 cursor-pointer text-[15px] text-heading underline decoration-accent underline-offset-4" onClick={() => setReply(SAMPLE_REPLY)}>Use example reply</button>
        <span className="text-[14px] text-muted">or press {SHORTCUT}</span>
      </div>
      {conflicts.length > 0 && <div className="rise space-y-3 border-l-2 border-accent bg-surface p-5">
        <h2 className="text-[26px]">The reply answers something you had filled in</h2>
        <ul className="space-y-4">{conflicts.map(c => <li key={c.key} className="text-[15px]">
          <p><b>{c.name}:</b> you wrote “{c.yours}”, the client said “{c.client}”.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="btn" onClick={() => { resetField(c.key); setConflicts(conflicts.filter(x => x.key !== c.key)); notify(`${c.name} now uses the client’s words`) }}>Use the client’s words</button>
            <button className="btn btn-ghost" onClick={() => setConflicts(conflicts.filter(x => x.key !== c.key))}>Keep mine</button>
          </div>
        </li>)}</ul>
      </div>}
      {changes && changes.length > 0 && progress && <section aria-labelledby="changes-title" className="rise space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-heading pb-3">
          <h2 id="changes-title" className="text-[30px]">What the reply changed</h2>
          <p className="flex items-center gap-2 text-[15px]">Decisions confirmed: <b className="figure text-[20px] font-medium">{progress.before}</b><Arrow className="size-4 text-muted" /><b className="figure text-[20px] font-medium">{progress.after}</b> of {progress.of}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-[15px]">
            <thead><tr className="border-b border-line">
              <th scope="col" className="py-3 pr-4 text-left"><span className="quiet-label">Decision</span></th><th scope="col" className="py-3 pr-4 text-left"><span className="quiet-label">Before</span></th><th scope="col" className="py-3 text-left"><span className="quiet-label">After</span></th>
            </tr></thead>
            <tbody>{changes.map(c => <tr key={c.key} className="border-b border-line align-top">
              <th scope="row" className="py-4 pr-4 font-semibold text-heading">{c.name}</th>
              <td className="py-4 pr-4"><StatusLabel label={c.from as Label} /><span className="mt-1 block text-muted">{c.was ? `“${c.was}”` : 'Not mentioned'}</span></td>
              <td className="py-4"><StatusLabel label={c.to as Label} /><span className="mt-1 block">“{c.quote}”</span></td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>}
    </>
  }

  return (
    <div hidden={!active}>
      <div className="wrap space-y-8 pt-6 pb-10 print:hidden lg:max-w-[1600px]">
        {demo && <div className="flex flex-wrap items-center justify-between gap-3 glass rounded-[16px] border border-line px-4 py-3 text-[15px]">
          <div className="min-w-[min(100%,28rem)] flex-1 space-y-2">
            <p><b className="font-medium text-heading">Demo, no account needed.</b> A sample client message has been checked for you. Press the button at the bottom to walk through all five steps.<span className="hidden sm:inline"> Create a free account to check your own messages and use AI.</span></p>
            <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0" role="group" aria-label="Demo samples">
              <span className="shrink-0 text-[14px] text-muted">Try another sample:</span>
              {ALL_SAMPLES.map(([n, t]) => <button key={n} type="button" aria-pressed={text === t} onClick={() => { setInput(t); check(t) }}
                className={`btn btn-sm whitespace-nowrap ${text === t ? '!border-heading !text-heading' : ''}`}>{n}</button>)}
            </div>
          </div>
          <div className="hidden gap-2 sm:flex"><a href="#/signup" className="btn btn-primary btn-sm">Get started free</a><a href="#/login" className="btn btn-sm">Sign in</a></div>
        </div>}
        <div className={demo ? '' : 'lg:hidden'}><Stepper names={STEPS} step={step} reached={reached} onGo={go} /></div>
        {/* On Review the AI second opinion sits in its own column on the right (wide screens), apart from the rules'
            results, so the two are never confused. On narrower screens it follows the results. */}
        <div className={step === 1 ? 'space-y-10 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0 xl:grid-cols-[minmax(0,1fr)_460px] xl:gap-8 2xl:grid-cols-[minmax(0,1fr)_540px] 2xl:gap-10' : ''}>
          <section key={step} aria-labelledby="step-title" className="rise min-w-0 space-y-10">
            {step === 2 && savedBanner}
            {pageTitle(title, sub)}
            {body}
            {statusLine}
          </section>
          {step === 1 && <aside aria-label="AI assistant" className="lg:sticky lg:top-6">
            {demo ? <AiReviewTeaser /> : <AiReview status={ai} text={text} found={found} onAccept={acceptAi} onUndo={undoAi} fix={aiActions} />}
          </aside>}
        </div>
      </div>
      {active && (step < 4
        ? <NextBar wide quiet={step === 3} onBack={e => step2(step - 1, e)} next={NEXT[step]} onNext={e => step2(step + 1, e)} />
        : <NextBar wide onBack={e => step2(3, e)} next={changes?.length ? 'See the updated brief' : undefined} onNext={e => step2(2, e)} />)}
      <Confetti burst={burst} />
      {hasResult && active && <PrintBrief data={exportData()} found={found} title={opened?.title} client={openedClient} />}
    </div>
  )
}
