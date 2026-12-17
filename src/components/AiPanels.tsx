import { useEffect, useRef, useState } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import { aiPolish, aiReview, mergeRuns, modelName, PROVIDER_NAME, providerOf, useAiSettings, type AiStatus, type AiSuggestion, type Run } from '../lib/ai'
import { describeMasked, maskPii } from '../lib/pii'
import { ArrowButton } from './Arrow'
import { IconCopy, IconGear, IconShield, IconSpark, IconUsers, ProviderIcon } from './Icons'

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
const MaskedNote = ({ what }: { what: string }) => what ? <p role="note" className="quiet-label flex-wrap"><IconShield className="size-3.5" />Hidden from the AI: {what}. They were replaced with placeholders and put back here.</p> : null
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

// Review: ask one model, or a team, for a second opinion. Suggestions only appear if their quote is really
// in the message, and nothing changes until the user accepts a suggestion.
export function AiReview({ status, text, found, onAccept }: { status: AiStatus | null; text: string; found: Finding[]; onAccept: (s: AiSuggestion) => void }) {
  const [settings] = useAiSettings()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<(ReturnType<typeof mergeRuns> & { forText: string; runs: Run[]; skipped: { model: string; error: string }[]; masked: string }) | null>(null)
  const [handled, setHandled] = useState<string[]>([])
  const [preview, setPreview] = useState(false)
  const slow = useSlow(busy)
  if (!status) return null

  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try {
      const { runs, skipped, masked } = await aiReview(text, settings)
      setResult({ ...mergeRuns(text, runs, found, settings.agreeOnly), forText: text, runs, skipped, masked }); setHandled([]); setPreview(false)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false); sending.current = false }
  }
  const open = result && result.forText === text ? result.suggestions.filter(s => !handled.includes(s.key)) : []
  const team = result && result.runs.length > 1

  return (
    <section aria-labelledby="ai-review-title" className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ai-review-title" className="flex items-center gap-2 text-[26px]"><IconSpark className="size-5 text-accent" />AI second opinion</h2>
        <div className="flex flex-wrap items-center gap-4">{status.enabled && <ModeLine status={status} />}<SettingsLink /></div>
      </div>
      {!status.enabled ? <Off /> : <>
        <p className="text-[15px] text-muted">{settings.mode === 'team' ? 'Several AI models read the message and look for anything the rules missed.' : 'An AI model reads the message and looks for anything the rules missed.'} <b className="font-medium text-ink">This sends the client’s message to the AI provider</b>, with emails, phone numbers, links and amounts hidden first. You see what will be sent before it goes. Every quote is checked against the message, and nothing changes until you accept it.</p>
        {!text && <p className="text-[15px] text-muted">This brief was opened without its original message, so there is nothing to check.</p>}
        {text && !preview && <ArrowButton onClick={() => setPreview(true)}>{result ? 'Ask again' : 'Get a second opinion'}</ArrowButton>}
        {text && preview && <SendPreview text={text} busy={busy} onSend={run} onCancel={() => setPreview(false)} />}
        {busy && <p role="status" className="text-[14px] text-muted">{settings.mode === 'team' ? 'Asking the team…' : 'Asking the AI…'}</p>}
        {busy && slow && <SlowNote />}
        <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
        {result && result.forText === text && <div className="space-y-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]" aria-label="Models that answered">
            {result.runs.map(r => <li key={r.model} className="flex items-center gap-2"><ProviderIcon provider={providerOf(r.model)} className="size-5" /><span className={r.ok ? 'text-ink' : 'text-muted line-through'}>{short(r.model)}</span>{!r.ok && <span className="text-muted">({r.error})</span>}</li>)}
          </ul>
          <MaskedNote what={result.masked} />
          {result.skipped.length > 0 && <p className="text-[14px] text-muted">Switched model: {result.skipped.map(s => `${short(s.model)}: ${s.error}`).join(' ')}</p>}
          {open.length === 0
            ? <p className="text-[15px]">{result.suggestions.length ? 'All suggestions handled.' : team ? 'The team agrees with the review. Nothing to add.' : 'The AI agrees with the review. Nothing to add.'}</p>
            : <ul className="divide-y divide-line border-y border-line">{open.map(s => (
                <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p><b className="font-semibold text-heading">{s.name}</b> <span className="text-[14px] text-muted">{WORD[s.from]} → {WORD[s.to]}</span></p>
                    <p className="mt-0.5"><span aria-hidden="true" className="mr-1 text-muted">↳</span>“{s.quote}”</p>
                    {s.note && <p className="mt-0.5 text-[14px] text-muted">{s.note}</p>}
                    {team && <p className="quiet-label mt-1"><IconUsers className="size-3.5" />{s.votes} of {result.answered} models agree</p>}
                  </div>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => { onAccept(s); setHandled(h => [...h, s.key]) }}>Accept</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setHandled(h => [...h, s.key])}>Dismiss</button>
                  </div>
                </li>
              ))}</ul>}
          {result.hidden > 0 && <p className="text-[14px] text-muted">{result.hidden} suggestion{result.hidden === 1 ? ' was' : 's were'} hidden because most of the team did not agree. You can change this in AI settings.</p>}
          {result.dropped > 0 && <p className="text-[14px] text-muted">{result.dropped} answer{result.dropped === 1 ? ' was' : 's were'} left out because the quote was not in the client’s message.</p>}
        </div>}
      </>}
    </section>
  )
}

// Ask: let the best (or chosen) model turn the selected questions into a friendlier message, as a separate draft.
export function AiPolish({ status, questions, format, onCopy }: { status: AiStatus | null; questions: string[]; format: 'email' | 'chat'; onCopy: (s: string) => void }) {
  const [settings] = useAiSettings()
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<{ text: string; model: string; skipped: { model: string; error: string }[]; masked: string } | null>(null)
  const [preview, setPreview] = useState(false)
  const slow = useSlow(busy)
  if (!status) return null
  if (!status.enabled) return <div className="flex flex-wrap items-center gap-4"><Off /><SettingsLink /></div>

  async function run() {
    // One request at a time, even if Send is pressed twice before the button turns into "Sending…".
    if (sending.current) return
    sending.current = true
    setBusy(true); setError('')
    try { const r = await aiPolish(questions, format, settings); setDraft({ text: r.message, model: r.model, skipped: r.skipped, masked: r.masked }); setPreview(false) }
    catch (e) { setError((e as Error).message) } finally { setBusy(false); sending.current = false }
  }
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn" onClick={() => setPreview(true)} disabled={busy || preview || !questions.length}><IconSpark className="size-4 text-accent" />{busy ? 'Polishing…' : draft ? 'Polish again' : 'Polish with AI'}</button>
        <span className="text-[14px] text-muted">Sends these questions (including any quoted client words) to the AI provider, with emails, phone numbers, links and amounts hidden. You see what will be sent first.</span>
        <SettingsLink />
      </div>
      {preview && <SendPreview text={questions.map((q, i) => `${i + 1}. ${q}`).join('\n')} busy={busy} onSend={run} onCancel={() => setPreview(false)} />}
      {busy && slow && <SlowNote />}
      <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
      {draft && <div className="space-y-3">
        <p className="quiet-label flex-wrap"><ProviderIcon provider={providerOf(draft.model)} className="size-5" />AI draft by {short(draft.model)} · check it before sending</p>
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
