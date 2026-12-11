import { useMemo } from 'react'
import { ANSWER_KEY } from '../data/answerKey'
import { HOLDOUT_KEY } from '../data/holdoutKey'
import { RULES } from '../data/decisionsAndRules'
import { evaluate, type Report } from '../engine/evaluate'

// Plan targets from Round 1: 0 invented quotes and at least 80% of known gaps caught on 20 or more requests.
const TARGET_GAPS = 0.8
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : 'n/a')
const nameOf = (key: string) => RULES.find(r => r.key === key)?.name ?? key
const yesNo = (ok: boolean) => (ok ? '✓ meets target' : '✕ below target')

function Column({ title, note, rep }: { title: string; note: string; rep: Report }) {
  const id = `acc-${title.toLowerCase().replace(/\W+/g, '-')}`
  return (
    <section aria-labelledby={id} className="rounded-[16px] border border-line p-4">
      <h3 id={id} className="font-bold">{title}</h3>
      <p className="mb-3 text-sm">{note}</p>
      <dl className="space-y-2 text-sm">
        <div><dt className="font-semibold">Requests checked</dt><dd>{rep.requests}</dd></div>
        <div><dt className="font-semibold">Invented quotes</dt><dd>{rep.inventedQuotes} · {yesNo(rep.inventedQuotes === 0)}</dd></div>
        <div><dt className="font-semibold">Known gaps caught</dt><dd>{rep.gapsCaught} of {rep.gapsKnown} ({pct(rep.gapsCaught, rep.gapsKnown)}) · {yesNo(rep.gapsCaught / rep.gapsKnown >= TARGET_GAPS)}</dd></div>
        <div><dt className="font-semibold">Exact label correct</dt><dd>{rep.labelsCorrect} of {rep.labelsChecked} ({pct(rep.labelsCorrect, rep.labelsChecked)})</dd></div>
        <div><dt className="font-semibold">Gaps wrongly called Confirmed</dt><dd>{rep.wrongConfirmed}</dd></div>
      </dl>
    </section>
  )
}

export default function AccuracyPanel() {
  const { tuning, holdout } = useMemo(() => ({ tuning: evaluate(ANSWER_KEY), holdout: evaluate(HOLDOUT_KEY) }), [])
  const summary = `${holdout.inventedQuotes + tuning.inventedQuotes} invented quotes · ${pct(holdout.gapsCaught, holdout.gapsKnown)} of gaps caught on held-out requests`
  return (
    <details className="rounded-[16px] border border-line p-5" open>
      <summary className="cursor-pointer text-lg font-semibold">How accurate is the analysis? <span className="block text-sm font-normal text-muted">{summary}</span></summary>
      <div className="mt-4 space-y-4">
        <p className="text-sm">
          We wrote {tuning.requests + holdout.requests} sample requests and labelled every decision by hand: Confirmed, Unclear or Missing.
          A <b>gap</b> is a decision the request leaves Unclear or Missing. A gap is <b>caught</b> when the tool does not call it Confirmed.
          An <b>invented quote</b> is a cited phrase that is not in the request. The scores below are computed live in your browser.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Column title="Held-out requests" rep={holdout} note="Written after the rules were tuned, so this is the fairer estimate. One rule was later fixed after a miss here, so it is not fully unseen." />
          <Column title="Tuning requests" rep={tuning} note="Used to fix the rules, so this score is flattering." />
        </div>
        {holdout.mismatches.length > 0 && <div>
          <h3 className="font-bold">Known misses on held-out requests</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
            {holdout.mismatches.map(m => <li key={m.id + m.key}>
              <b>{nameOf(m.key)}</b> in “{HOLDOUT_KEY.find(r => r.id === m.id)?.text}” — expected {m.expected}, got {m.got}{m.quote ? ` (cited “${m.quote}”)` : ''}.
            </li>)}
          </ul>
        </div>}
        <p className="text-sm"><b>Limits.</b> Small sets written by the team, not a representative study. The tool matches words and patterns, so unusual phrasing, other languages and chatty messages can fool it. Always review the result yourself.</p>
      </div>
    </details>
  )
}
