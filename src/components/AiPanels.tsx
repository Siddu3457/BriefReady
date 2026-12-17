import { useEffect, useRef, useState } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import { aiPolish, aiReview, mergeRuns, modelName, openKeys, PROVIDER_NAME, providerOf, reviewKey, useAiSettings, type AiStatus, type AiSuggestion, type Run } from '../lib/ai'
import { describeMasked, maskPii } from '../lib/pii'
import { IconCopy, IconGear, IconShield, IconSpark, IconTick, IconUsers, ProviderIcon } from './Icons'

const WORD: Record<Label, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }
const short = (ref: string) => `${modelName(ref)} (${PROVIDER_NAME[providerOf(ref)] ?? providerOf(ref)})`

// After a few seconds of waiting, say so: free models can be slow, and there is a way out.
function useSlow(busy: boolean, ms = 8000) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!busy) { setSlow(false); return }
    const t = setTimeout(() => setSlow(true), ms)
    return () => clearTimeout(t)
  }, [busy, ms])
  return slow
}
// Shown before anything is sent: exactly the text the AI will get, with each hidden detail as a highlighted placeholder.
// Nothing leaves the browser until the user presses Send.
function SendPreview({ text, onSend, onCancel, busy }: { text: string; onSend: () => void; onCancel: () => void; busy: boolean }) {
  const m = maskPii(text)
  const what = describeMasked(m.counts)
  const parts = m.text.split(/(\[(?:email|link|card number|ID number|PAN|phone|amount) \d+\])/)
  return (
    <div role="region" aria-label="What the AI will see" className="space-y-3 rounded-xl border border-line p-4">
      <p className="quiet-label flex-wrap"><IconShield className="size-3.5" />{what ? `Hidden before sending: ${what}. They come back in the answer.` : 'No emails, phone numbers, links or amounts found to hide.'}</p>
      <p className="text-[14px] text-muted">This is exactly what the AI will see:</p>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words font-sans text-[15px] leading-[1.6] text-ink">{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-accent/15 px-1 text-heading">{p}</mark> : p))}</pre>
      <div className="flex flex-wrap gap-3">
        <button className="btn" onClick={onSend} disabled={busy}><IconSpark className="size-4 text-accent" />{busy ? 'Sending…' : 'Send to AI'}</button>
        <button className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </div>
  )
}

// Shown after an AI call when personal details were swapped for placeholders before sending.
const MaskedNote = ({ what }: { what: string }) => what ? <p role="note" className="quiet-label flex-wrap normal-case tracking-normal text-[13px]"><IconShield className="size-3.5" />Hidden from the AI: {what}. They were replaced with placeholders and put back here.</p> : null
const SlowNote = () => <p role="status" className="text-[14px] text-muted">Still working… free models can take up to 30 seconds. You can wait, or pick a faster model in AI settings.</p>

function Off() {
  return <p className="text-[14px] text-muted">AI assist is off on this site. <span className="text-ink">Site owner:</span> add a free key such as <code>GEMINI_API_KEY</code> on the server to switch it on (see the README).</p>
}
const SettingsLink = () => <a href="#/settings" className="inline-flex min-h-11 items-center gap-1.5 text-[14px] text-heading underline decoration-accent underline-offset-4"><IconGear className="size-4" />AI settings</a>

function ModeLine({ status }: { status: AiStatus }) {
  const [s] = useAiSettings()
  const text = s.mode === 'team' ? `Team of ${s.team.length || Math.min(status.auto.length, 3)} model${(s.team.length || status.auto.length) === 1 ? '' : 's'}`
    : s.mode === 'choose' && s.review ? short(s.review) : `Auto · ${status.model ? short(status.model) : ''}`
  return <span className="quiet-label">{s.mode === 'team' && <IconUsers className="size-3.5" />}{text}</span>
}

type ReviewResult = ReturnType<typeof mergeRuns> & { forText: string; key: string; keys: string[]; runs: Run[]; skipped: { model: string; error: string }[]; masked: string; cached: boolean }
export type AiState = 'off' | 'idle' | 'loading' | 'done' | 'failed'
const STATE_WORD: Record<AiState, string> = { off: 'Off', idle: 'Not run yet', loading: 'Checking…', done: 'Done', failed: 'Did not finish' }
const StateChip = ({ state }: { state: AiState }) => <span className="ai-chip" data-state={state} data-testid="ai-state">{state === 'done' && <IconTick className="size-3.5" />}{STATE_WORD[state]}</span>
const listNames = (names: string[]) => names.length <= 3 ? names.join(', ').replace(/, ([^,]*)$/, ' and $1') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`

// Review: the AI rereads the message for what the rules left open (Unclear or Missing) and suggests changes,
// each backed by a quote that is checked to really be in the message. Nothing changes until the user accepts.
// It runs only when the user asks, once per message: an unchanged message reuses the answer it already got.
export function AiReview({ status, text, found, onAccept }: { status: AiStatus | null; text: string; found: Finding[]; onAccept: (s: AiSuggestion) => void }) {
  const [settings] = useAiSettings()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ReviewResult | null>(null)
  const [handled, setHandled] = useState<string[]>([])
  const [preview, setPreview] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const slow = useSlow(busy)
  if (!status) return null

  const keys = openKeys(found)
  const openNames = found.filter(f => f.label !== 'confirmed').map(f => f.name)
  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try {
      const r = await aiReview(text, settings, keys)
      setResult({ ...mergeRuns(text, r.runs, found, settings.agreeOnly), forText: text, key: reviewKey(text, settings, keys), keys, runs: r.runs, skipped: r.skipped, masked: r.masked, cached: r.cached })
      if (r.left !== undefined) setLeft(r.left)
      setHandled([]); setPreview(false)
    } catch (e) { setError((e as Error).message); setPreview(false) } finally { setBusy(false); sending.current = false }
  }
  const current = result && result.forText === text ? result : null
  // Still the same question (same message, same open decisions, same models)? Then asking again would only repeat the answer.
  const same = !!current && current.key === reviewKey(text, settings, current.keys)
  const open = current ? current.suggestions.filter(s => !handled.includes(s.key)) : []
  const team = current && current.runs.length > 1
  const state: AiState = !status.enabled ? 'off' : busy ? 'loading' : error ? 'failed' : current ? 'done' : 'idle'
  const quota = left !== null ? `${left} AI check${left === 1 ? '' : 's'} left this hour` : status.limit ? `Uses 1 of your ${status.limit} AI checks this hour` : ''
  const allConfirmed = openNames.length === 0

  return (
    <section aria-labelledby="ai-review-title" className="ai-panel space-y-4" data-ai-state={state}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="ai-review-title" className="flex items-center gap-2.5 text-[26px]"><span className="grid size-9 place-items-center rounded-full bg-tint"><IconSpark className="size-5 text-accent" /></span>AI second opinion</h2>
          <StateChip state={state} />
        </div>
        <div className="flex flex-wrap items-center gap-4">{status.enabled && <span className="hidden sm:inline-flex"><ModeLine status={status} /></span>}<SettingsLink /></div>
      </div>
      {!status.enabled ? <Off /> : <>
        <p className="text-[16px] leading-[1.6]" data-testid="ai-purpose"><b className="font-semibold text-heading">Catch what the rules missed.</b>{' '}
          {allConfirmed
            ? 'The rules confirmed every decision. The AI can double-check that none of them is vaguer than it looks.'
            : <>The rules only know set phrases, so they may have missed how this client put it. The AI rereads the message for the {openNames.length} open item{openNames.length === 1 ? '' : 's'} ({listNames(openNames)}) and suggests changes, each with the client’s exact words.</>}
          {' '}You choose what to keep.</p>
        <p className="quiet-label flex-wrap normal-case tracking-normal text-[13px]"><IconShield className="size-3.5" />Emails, phone numbers, links and amounts are hidden before sending, and you see exactly what goes.</p>
        {!text && <p className="text-[15px] text-muted">This brief was opened without its original message, so there is nothing to check.</p>}
        {text && !preview && !busy && !same && <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button className="btn btn-primary" onClick={() => setPreview(true)}><IconSpark className="size-4" />{error ? 'Try again' : current ? 'Ask with the new settings' : 'Get AI second opinion'}</button>
          {quota && <span className="text-[14px] text-muted">{quota}</span>}
        </div>}
        {text && preview && <SendPreview text={text} busy={busy} onSend={run} onCancel={() => setPreview(false)} />}
        {busy && <p role="status" className="flex items-center gap-2 text-[15px] text-heading"><span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />{settings.mode === 'team' ? 'Asking the team…' : 'Asking the AI…'} Your review stays as it is meanwhile.</p>}
        {busy && slow && <SlowNote />}
        {error && !busy && <div role="alert" className="rounded-xl border border-error/50 p-3 text-[15px]"><p className="font-medium text-error">{error}</p><p className="mt-1 text-muted">Nothing was changed: the rules’ review on this page still stands.</p></div>}
        {current && !busy && <div className="space-y-3" aria-live="polite">
          <p className="text-[18px] font-semibold text-heading" data-testid="ai-summary">{current.suggestions.length === 0
            ? (team ? 'The team agrees with the rules. Nothing to add.' : 'The AI agrees with the rules. Nothing to add.')
            : open.length === 0 ? 'All AI suggestions handled.'
            : `The AI found ${open.length} thing${open.length === 1 ? '' : 's'} the rules missed.`}</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]" aria-label="Models that answered">
            {current.runs.map(r => <li key={r.model} className="flex items-center gap-2"><ProviderIcon provider={providerOf(r.model)} className="size-5" /><span className={r.ok ? 'text-ink' : 'text-muted line-through'}>{short(r.model)}</span>{!r.ok && <span className="text-muted">({r.error})</span>}</li>)}
          </ul>
          {open.length > 0 && <ul className="divide-y divide-line border-y border-line">{open.map(s => (
            <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid="ai-suggestion">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="font-semibold text-heading">{s.name}</b>
                  <span className="text-[14px] text-muted">Rules: {WORD[s.from]}</span><span aria-hidden="true" className="text-muted">→</span><span className="rounded-full bg-tint px-2 text-[14px] font-medium text-heading">AI: {WORD[s.to]}</span></p>
                <p className="mt-0.5"><span aria-hidden="true" className="mr-1 text-muted">↳</span>“{s.quote}”</p>
                {s.note && <p className="mt-0.5 text-[14px] text-muted">{s.note}</p>}
                {team && <p className="quiet-label mt-1"><IconUsers className="size-3.5" />{s.votes} of {current.answered} models agree</p>}
              </div>
              <div className="flex gap-2">
                <button className="btn btn-sm btn-accent" onClick={() => { onAccept(s); setHandled(h => [...h, s.key]) }}>Accept<span className="sr-only"> {s.name} as {WORD[s.to]}</span></button>
                <button className="btn btn-sm btn-ghost" onClick={() => setHandled(h => [...h, s.key])}>Dismiss<span className="sr-only"> {s.name}</span></button>
              </div>
            </li>
          ))}</ul>}
          {open.length > 1 && <button className="btn btn-sm" onClick={() => { open.forEach(onAccept); setHandled(h => [...h, ...open.map(s => s.key)]) }}>Accept all {open.length}</button>}
          <MaskedNote what={current.masked} />
          {current.skipped.length > 0 && <p className="text-[14px] text-muted">Switched model: {current.skipped.map(s => `${short(s.model)}: ${s.error}`).join(' ')}</p>}
          {current.hidden > 0 && <p className="text-[14px] text-muted">{current.hidden} suggestion{current.hidden === 1 ? ' was' : 's were'} hidden because most of the team did not agree. You can change this in AI settings.</p>}
          {current.dropped > 0 && <p className="text-[14px] text-muted">{current.dropped} answer{current.dropped === 1 ? ' was' : 's were'} left out because the quote was not in the client’s message.</p>}
          {same && <p className="text-[14px] text-muted" data-testid="ai-reused">{current.cached ? 'Same message as before, so the earlier answer was reused: no new AI call.' : 'Already checked. Asking again about the same message would give the same answer.'} To ask a different AI, change the model in AI settings.</p>}
        </div>}
      </>}
    </section>
  )
}

// The demo has no account, so it cannot call the AI. It still says what the AI does, with a labelled example.
export function AiReviewTeaser() {
  return (
    <section aria-labelledby="ai-review-title" className="ai-panel space-y-3" data-ai-state="off">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="ai-review-title" className="flex items-center gap-2.5 text-[26px]"><span className="grid size-9 place-items-center rounded-full bg-tint"><IconSpark className="size-5 text-accent" /></span>AI second opinion</h2>
        <span className="ai-chip">With a free account</span>
      </div>
      <p className="text-[16px] leading-[1.6]"><b className="font-semibold text-heading">Catch what the rules missed.</b> The rules only know set phrases. With an account, one press asks an AI to reread the message for the open items and suggest changes, each with the client’s exact words. Emails, phone numbers, links and amounts are hidden first, and you choose what to keep.</p>
      <div className="rounded-xl border border-line bg-surface p-3 text-[15px]">
        <p className="quiet-label">Example of a suggestion</p>
        <p className="mt-1"><b className="font-semibold text-heading">Features</b> <span className="text-[14px] text-muted">Rules: Missing → </span><span className="rounded-full bg-tint px-2 text-[14px] font-medium text-heading">AI: Confirmed</span></p>
        <p className="mt-0.5"><span aria-hidden="true" className="mr-1 text-muted">↳</span>“customers should be able to order cakes online”</p>
      </div>
      <a href="#/signup" className="btn btn-primary"><IconSpark className="size-4" />Create a free account to use AI</a>
    </section>
  )
}

// Ask: let the best (or chosen) model turn the selected questions into a friendlier message, as a separate draft.
export function AiPolish({ status, questions, format, onCopy }: { status: AiStatus | null; questions: string[]; format: 'email' | 'chat'; onCopy: (s: string) => void }) {
  const [settings] = useAiSettings()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<{ text: string; model: string; skipped: { model: string; error: string }[]; masked: string; cached?: boolean } | null>(null)
  const [preview, setPreview] = useState(false)
  const slow = useSlow(busy)
  if (!status) return null
  if (!status.enabled) return <div className="flex flex-wrap items-center gap-4"><Off /><SettingsLink /></div>

  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try { const r = await aiPolish(questions, format, settings); setDraft({ text: r.message, model: r.model, skipped: r.skipped, masked: r.masked, cached: r.cached }); setPreview(false) }
    catch (e) { setError((e as Error).message) } finally { setBusy(false); sending.current = false }
  }
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn btn-accent" onClick={() => setPreview(true)} disabled={busy || preview || !questions.length}><IconSpark className="size-4 text-accent" />{busy ? 'Polishing…' : draft ? 'Polish again' : 'Polish with AI'}</button>
        <span className="text-[14px] text-muted"><b className="font-medium text-ink">Turns these questions into a warm, ready-to-send message.</b> Your own list above stays as it is. Emails, phone numbers, links and amounts are hidden before sending, and you see what goes first.</span>
        <SettingsLink />
      </div>
      {preview && <SendPreview text={questions.map((q, i) => `${i + 1}. ${q}`).join('\n')} busy={busy} onSend={run} onCancel={() => setPreview(false)} />}
      {busy && slow && <SlowNote />}
      <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
      {draft && <div className="space-y-3">
        <p className="quiet-label flex-wrap"><ProviderIcon provider={providerOf(draft.model)} className="size-5" />AI draft by {short(draft.model)} · check it before sending</p>
        {draft.cached && <p className="text-[14px] text-muted">Same questions as before, so the earlier draft was reused: no new AI call.</p>}
        <MaskedNote what={draft.masked} />
        {draft.skipped.length > 0 && <p className="text-[14px] text-muted">Switched model: {draft.skipped.map(s => `${short(s.model)}: ${s.error}`).join(' ')}</p>}
        <label htmlFor="ai-draft" className="sr-only">AI draft message</label>
        <textarea id="ai-draft" className="field min-h-48 text-[16px] leading-[1.7]" value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} />
        <div className="flex gap-3">
          <button className="btn" onClick={() => onCopy(draft.text)}><IconCopy className="size-4" />Copy AI draft</button>
          <button className="btn btn-ghost" onClick={() => setDraft(null)}>Discard</button>
        </div>
      </div>}
    </div>
  )
}
