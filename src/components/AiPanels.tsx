import { useState } from 'react'
import type { Finding, Label } from '../engine/ruleEngine'
import { aiPolish, aiReview, checkAiFindings, type AiStatus, type AiSuggestion } from '../lib/ai'
import { ArrowButton } from './Arrow'
import { IconCopy, IconSpark } from './Icons'

const WORD: Record<Label, string> = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing' }

function Off() {
  return <p className="text-[14px] text-muted">AI assist is off on this site. <span className="text-ink">Site owner:</span> add <code>GEMINI_API_KEY</code> on the server to switch it on (see the README).</p>
}

// Review: ask Gemini for a second opinion. Suggestions only appear if their quote is really in the message,
// and nothing changes until the user accepts a suggestion.
export function AiReview({ status, text, found, onAccept }: { status: AiStatus | null; text: string; found: Finding[]; onAccept: (s: AiSuggestion) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ suggestions: AiSuggestion[]; dropped: number; forText: string } | null>(null)
  const [handled, setHandled] = useState<string[]>([])
  if (!status) return null

  async function run() {
    setBusy(true); setError('')
    try {
      const raw = await aiReview(text)
      setResult({ ...checkAiFindings(text, raw, found), forText: text }); setHandled([])
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const open = result && result.forText === text ? result.suggestions.filter(s => !handled.includes(s.key)) : []

  return (
    <section aria-labelledby="ai-review-title" className="panel space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ai-review-title" className="flex items-center gap-2 text-[26px]"><IconSpark className="size-5 text-gold" />AI second opinion</h2>
        {status.enabled && status.model && <span className="quiet-label">{status.model}</span>}
      </div>
      {!status.enabled ? <Off /> : <>
        <p className="text-[15px] text-muted">Gemini reads the message and looks for anything the rules missed. <b className="font-medium text-ink">This sends the client’s message to Google.</b> Every quote it gives is checked against the message, and nothing changes until you accept it.</p>
        {!text && <p className="text-[15px] text-muted">This brief was opened without its original message, so there is nothing to check.</p>}
        {text && <ArrowButton onClick={run} disabled={busy}>{busy ? 'Asking Gemini…' : result ? 'Ask again' : 'Get a second opinion'}</ArrowButton>}
        <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
        {result && result.forText === text && <div className="space-y-3">
          {open.length === 0
            ? <p className="text-[15px]">{result.suggestions.length ? 'All suggestions handled.' : 'Gemini agrees with the review. Nothing to add.'}</p>
            : <ul className="divide-y divide-line border-y border-line">{open.map(s => (
                <li key={s.key} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p><b className="font-semibold text-heading">{s.name}</b> <span className="text-[14px] text-muted">{WORD[s.from]} → {WORD[s.to]}</span></p>
                    <p className="mt-0.5"><span aria-hidden="true" className="mr-1 text-muted">↳</span>“{s.quote}”</p>
                    {s.note && <p className="mt-0.5 text-[14px] text-muted">{s.note}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button className="btn btn-sm" onClick={() => { onAccept(s); setHandled(h => [...h, s.key]) }}>Accept</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setHandled(h => [...h, s.key])}>Dismiss</button>
                  </div>
                </li>
              ))}</ul>}
          {result.dropped > 0 && <p className="text-[14px] text-muted">{result.dropped} answer{result.dropped === 1 ? ' was' : 's were'} left out because the quote was not in the client’s message.</p>}
        </div>}
      </>}
    </section>
  )
}

// Ask: let Gemini turn the selected questions into a friendlier message. The original stays; this is a separate draft.
export function AiPolish({ status, questions, format, onCopy }: { status: AiStatus | null; questions: string[]; format: 'email' | 'chat'; onCopy: (s: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  if (!status) return null
  if (!status.enabled) return <Off />

  async function run() {
    setBusy(true); setError('')
    try { setDraft(await aiPolish(questions, format)) } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-4">
        <button className="btn" onClick={run} disabled={busy || !questions.length}><IconSpark className="size-4 text-gold" />{busy ? 'Polishing…' : draft ? 'Polish again' : 'Polish with Gemini'}</button>
        <span className="text-[14px] text-muted">Sends these questions (including any quoted client words) to Google.</span>
      </div>
      <p role="status" className="text-[15px] font-medium text-error empty:hidden">{error}</p>
      {draft && <div className="space-y-3">
        <p className="quiet-label">AI draft · check it before sending</p>
        <label htmlFor="ai-draft" className="sr-only">AI draft message</label>
        <textarea id="ai-draft" className="field min-h-48 text-[16px] leading-[1.7]" value={draft} onChange={e => setDraft(e.target.value)} />
        <div className="flex gap-3">
          <button className="btn" onClick={() => onCopy(draft)}><IconCopy className="size-4" />Copy AI draft</button>
          <button className="btn btn-ghost" onClick={() => setDraft('')}>Discard</button>
        </div>
      </div>}
    </div>
  )
}
