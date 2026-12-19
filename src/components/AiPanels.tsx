import { useEffect, useRef, useState } from 'react'
import { AutoTextarea } from './AutoTextarea'
import type { Finding } from '../engine/ruleEngine'
import { score } from '../engine/questions'
import { aiPolish, aiReview, mergeRuns, modelName, openKeys, PROVIDER_NAME, providerOf, reviewKey, useAiSettings, type AiFix, type AiStatus, type AiSuggestion, type Run } from '../lib/ai'
import { describeMasked, maskPii } from '../lib/pii'
import { IconCopy, IconGear, IconShield, IconSpark, IconTick, IconX, ProviderIcon } from './Icons'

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
// "See what's sent": exactly the text the AI gets, with each hidden detail as a highlighted placeholder. Closed by default.
function WhatsSent({ text }: { text: string }) {
  const m = maskPii(text)
  const what = describeMasked(m.counts)
  const parts = m.text.split(/(\[(?:email|link|card number|ID number|PAN|phone|amount) \d+\])/)
  return (
    <details className="text-[14px] text-muted">
      <summary className="cursor-pointer">See what’s sent</summary>
      <div role="region" aria-label="What the AI will see" className="mt-2 space-y-2 rounded-xl border border-line bg-surface p-3">
        {what && <p>Hidden: {what}</p>}
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words font-sans text-[15px] leading-[1.6] text-ink">{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-accent/15 px-1 text-heading">{p}</mark> : p))}</pre>
      </div>
    </details>
  )
}
const Private = () => <span className="ai-chip normal-case tracking-normal"><IconShield className="size-3.5" />Personal info hidden</span>

// Shown after an AI call when personal details were swapped for placeholders before sending.
const MaskedNote = ({ what }: { what: string }) => what ? <p role="note">Hidden from the AI: {what}.</p> : null
const SlowNote = () => <p role="status" className="text-[14px] text-muted">Still working… free models can take up to 30 s.</p>

function Off() {
  return <p className="text-[14px] text-muted">AI assist is off on this site. <span className="text-ink">Site owner:</span> add a free key such as <code>GEMINI_API_KEY</code> on the server to switch it on (see the README).</p>
}
const SettingsLink = () => <a href="#/settings" title="AI settings" className="inline-flex min-h-11 min-w-11 justify-center items-center gap-1.5 text-[14px] text-heading underline decoration-accent underline-offset-4"><IconGear className="size-4" /><span className="sr-only">AI settings</span></a>


type ReviewResult = ReturnType<typeof mergeRuns> & { forText: string; key: string; keys: string[]; runs: Run[]; skipped: { model: string; error: string }[]; masked: string; cached: boolean }

// What the AI's fix ideas can do on the page: fill a brief field (as the user's own choice) or set a question.
export type FixActions = { onFixes: (f: AiFix[]) => void; onPick: (key: string, option: string) => void; onUndoPick: (key: string) => void }

// One row of the result: an item, what the AI suggests, Accept and Dismiss. Both can be undone: the row stays in place.
type Row = { id: string; name: string; what: string; text: string; accept: () => void; undo: () => void }
type Handled = Record<string, 'accepted' | 'dismissed'>

const Title = () => <h2 id="ai-review-title" className="flex items-center gap-2 whitespace-nowrap text-[22px]"><IconSpark className="size-5 text-accent" />AI second opinion</h2>
const PURPOSE = 'Find what the rules missed.'

// Review: one button. The AI rereads the message for the items the rules left open and returns a short list:
// things the client did say (checked word for word), and a suggested answer for each open item. Nothing changes
// until the user presses Accept. An unchanged message is never sent twice.
export function AiReview({ status, text, found, onAccept, onUndo, fix }: { status: AiStatus | null; text: string; found: Finding[]; onAccept: (s: AiSuggestion) => void; onUndo: (key: string) => void; fix?: FixActions }) {
  const [settings] = useAiSettings()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ReviewResult | null>(null)
  const [handled, setHandled] = useState<Handled>({})
  const slow = useSlow(busy)
  if (!status) return null

  const keys = openKeys(found)
  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try {
      const r = await aiReview(text, settings, keys)
      const merged = mergeRuns(text, r.runs, found, settings.agreeOnly)
      setResult({ ...merged, forText: text, key: reviewKey(text, settings, keys), keys, runs: r.runs, skipped: r.skipped, masked: r.masked, cached: r.cached })
      fix?.onFixes(merged.fixes)
      setHandled({})
    } catch (e) { setError((e as Error).message) } finally { setBusy(false); sending.current = false }
  }
  const current = result && result.forText === text ? result : null
  const same = !!current && current.key === reviewKey(text, settings, current.keys)
  const isOpen = (key: string) => found.find(f => f.key === key)?.label !== 'confirmed'
  const rows: Row[] = current ? [
    ...current.suggestions.map(s => ({ id: `s-${s.key}`, name: s.name, what: s.to === 'confirmed' ? 'Found' : 'Vague', text: s.quote, accept: () => onAccept(s), undo: () => onUndo(s.key) })),
    ...(fix ? current.fixes.filter(x => x.options.length && isOpen(x.key) && !current.suggestions.some(s => s.key === x.key))
      .sort((a, b) => score(b.key, b.label === 'unclear') - score(a.key, a.label === 'unclear'))
      .map(x => ({ id: `f-${x.key}`, name: x.name, what: 'Idea', text: x.options[0], accept: () => fix.onPick(x.key, x.options[0]), undo: () => fix.onUndoPick(x.key) })) : []),
  ] : []
  const mark = (id: string, v?: 'accepted' | 'dismissed') => setHandled(h => { const n = { ...h }; if (v) n[id] = v; else delete n[id]; return n })
  const left = rows.filter(r => !handled[r.id]).length

  return (
    <section aria-labelledby="ai-review-title" className="ai-panel space-y-3" data-ai-state={!status.enabled ? 'off' : busy ? 'loading' : error ? 'failed' : current ? 'done' : 'idle'}>
      <div className="flex items-start justify-between gap-2"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Title />{status.enabled && <Private />}</div><SettingsLink /></div>
      {!status.enabled ? <Off /> : <>
        <p className="text-[15px] text-muted" data-testid="ai-purpose">{PURPOSE}</p>
        {!text && <p className="text-[15px] text-muted">This brief was opened without its original message, so there is nothing to check.</p>}
        {text && !same && <button className="btn btn-primary" disabled={busy} onClick={run}>
          {busy ? <><span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />Checking…</> : <><IconSpark className="size-4" />{error ? 'Try again' : 'Get AI second opinion'}</>}</button>}
        {text && !current && !busy && <WhatsSent text={text} />}
        {busy && <p role="status" className="sr-only">Asking the AI…</p>}
        {busy && slow && <SlowNote />}
        {error && !busy && <p role="alert" className="text-[15px] text-error">{error}</p>}
        {current && !busy && <>
          {rows.length === 0
            ? <p className="text-[15px]" data-testid="ai-summary">{current.suggestions.length || current.fixes.length ? 'All done.' : 'Nothing to add.'}</p>
            : <>
            <ul className="divide-y divide-line border-y border-line" data-testid="ai-rows">{rows.map(r => {
              const h = handled[r.id]
              return (
              <li key={r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 py-3 text-[15px]" data-testid="ai-row" data-state={h ?? 'open'}>
                <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <b className={`font-semibold ${h === 'dismissed' ? 'text-muted' : 'text-heading'}`}>{r.name}</b>{' '}
                  <span className="ai-chip normal-case tracking-normal max-2xl:sr-only">{r.what}</span>{' '}
                </span>
                {/* The whole suggestion, wrapped onto as many lines as it needs */}
                <span className={`col-span-2 row-start-2 break-words leading-snug ${h === 'dismissed' ? 'text-muted line-through' : ''}`} data-testid="ai-row-text">“{r.text}”</span>
                {h
                  ? <span className="flex shrink-0 items-center gap-2 row-start-1 col-start-2">
                    <span className="quiet-label normal-case tracking-normal">{h === 'accepted' ? <><IconTick className="size-3.5 text-accent" />Accepted</> : 'Dismissed'}</span>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => { if (h === 'accepted') r.undo(); mark(r.id) }}>Undo<span className="sr-only"> {h === 'accepted' ? 'accept' : 'dismiss'} for {r.name}</span></button>
                  </span>
                  : <span className="col-start-2 row-start-1 flex shrink-0 items-center gap-1">
                    <button className="btn btn-sm btn-accent" onClick={() => { r.accept(); mark(r.id, 'accepted') }}>Accept<span className="sr-only"> {r.name}</span></button>
                    <button type="button" aria-label={`Dismiss ${r.name}`} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:text-heading" onClick={() => mark(r.id, 'dismissed')}><IconX className="size-4" /></button>
                  </span>}
              </li>
            )})}</ul>
            {left === 0 && <p className="text-[15px]" data-testid="ai-summary">All done.</p>}
            </>}
          <details className="text-[14px] text-muted">
            <summary className="cursor-pointer">Details</summary>
            <div className="mt-2 space-y-1.5">
              <p>Model: {current.runs.map(r => short(r.model)).join(', ')}{current.cached ? ' (earlier answer reused)' : ''}</p>
              <p>Found: the client’s exact words. Idea: AI’s suggestion, saved as your choice.</p>
              <MaskedNote what={current.masked} />
              {current.skipped.length > 0 && <p>Switched model: {current.skipped.map(s => `${short(s.model)}: ${s.error}`).join(' ')}</p>}
              {current.hidden > 0 && <p>Hidden (team disagreed): {current.hidden}</p>}
              {current.dropped > 0 && <p>Dropped (quote not in message): {current.dropped}</p>}
            </div>
          </details>
        </>}
      </>}
    </section>
  )
}

// The demo has no account, so it cannot call the AI. It says what the AI does and links to sign-up.
export function AiReviewTeaser() {
  return (
    <section aria-labelledby="ai-review-title" className="ai-panel space-y-3" data-ai-state="off">
      <div className="flex flex-wrap items-center gap-3"><Title /><Private /></div>
      <p className="text-[15px] text-muted">{PURPOSE}</p>
      <a href="#/signup" className="btn btn-primary"><IconSpark className="size-4" />Sign up to use AI</a>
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
  const slow = useSlow(busy)
  if (!status) return null
  if (!status.enabled) return <div className="flex flex-wrap items-center gap-4"><Off /><SettingsLink /></div>

  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try { const r = await aiPolish(questions, format, settings); setDraft({ text: r.message, model: r.model, skipped: r.skipped, masked: r.masked, cached: r.cached }) }
    catch (e) { setError((e as Error).message) } finally { setBusy(false); sending.current = false }
  }
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn btn-accent" onClick={run} disabled={busy || !questions.length}><IconSpark className="size-4 text-accent" />{busy ? 'Polishing…' : draft ? 'Polish again' : 'Polish with AI'}</button>
        <Private />
        <SettingsLink />
      </div>
      {!draft && !busy && questions.length > 0 && <WhatsSent text={questions.map((q, i) => `${i + 1}. ${q}`).join('\n')} />}
      {busy && slow && <SlowNote />}
      <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
      {draft && <div className="space-y-3">
        <p className="quiet-label flex-wrap"><ProviderIcon provider={providerOf(draft.model)} className="size-5" />AI draft · check before sending</p>
        <label htmlFor="ai-draft" className="sr-only">AI draft message</label>
        <AutoTextarea id="ai-draft" className="field min-h-48 text-[16px] leading-[1.7]" value={draft.text} onChange={e => setDraft({ ...draft, text: e.target.value })} />
        <div className="flex gap-3">
          <button className="btn" onClick={() => onCopy(draft.text)}><IconCopy className="size-4" />Copy AI draft</button>
          <button className="btn btn-ghost" onClick={() => setDraft(null)}>Discard</button>
        </div>
      </div>}
    </div>
  )
}
