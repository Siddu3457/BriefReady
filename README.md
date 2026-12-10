# BriefReady

Paste a client's project request. BriefReady shows what is **Confirmed**, what is **Unclear** and what is **Missing**, quotes the client's own words as evidence, and produces an editable brief, a deliverables checklist and a ranked list of questions to send back.

> Team **No Guess Work** (Dinakaran S, Siddhartha) · CodeEncoders · Round 2: The Build

**Live demo:** _add the deployed link here_
**Repository:** _add the public repository link here_

Everything runs in the browser. There is no server, no database and no AI model in the product, and the page makes no third-party requests. Nothing a user pastes is sent anywhere or stored.

## The problem

Requests like "Build a modern website quickly." leave out the pages, features, content, deadline and definition of done. Builder and client then expect different things. Tools that fill the gaps invent details as if the client had said them. BriefReady does the opposite: a point is only **Confirmed** when an exact phrase from the request, backed by a rule, proves it. Everything else reads **To be confirmed**.

## How it works

1. **Paste** one request (up to 3,000 characters) or pick an example. A short line shows the counts as you type. Press **Check this message** or Ctrl/⌘ + Enter.
2. **Review.** Every finding is labelled Confirmed, Unclear or Missing and cites the phrase it is based on. The original message sits beside the review with each cited phrase highlighted (solid underline = Confirmed, dotted = Unclear). Click a finding to scroll to its phrase and make it pulse. A bar shows how many of the 13 key decisions are confirmed.
3. **Brief.** An editable brief (13 decisions plus deliverable and style) and a deliverables checklist built only from Confirmed items. Fields are split into **From the client** and **Still to confirm**; open fields show "To be confirmed" until you type in them. The checklist can be edited, ticked, added to and pruned. Copy as Markdown, download a `.md` file, or **Print / PDF** a clean one-page brief. Anything you type yourself is marked **✎ added by you** on screen and in every export ("added by you, not stated by the client"), never shown as the client's words, and its question on the Ask step starts unticked (you can still ask). If a client reply later answers a field you filled in, you choose between your text and the client's words.
4. **Ask.** Up to 8 questions, ranked by how much each answer changes scope, cost and timeline. Questions quote the client's vague wording ("You said “quickly”. What is the delivery date, and is it fixed?"). Edit or untick questions, choose Email or Chat format, then copy the message, download Markdown or print.
5. **Reply.** Paste the client's reply. Open items that it answers are filled in with quotes from the reply. A before → after line shows each change, with the old and new label and quote, and how far the completeness count moved. When every key decision is confirmed, a short celebration plays (not with reduced motion).

If the tool missed something, select the words in the original message and confirm them against a decision. The item becomes Confirmed with your own quote.

## The three improvements (from our Round 1 plan)

| # | Improvement | What was built | Evidence |
|---|---|---|---|
| 1 | Verified-evidence engine | Every finding must pass two checks: the quoted phrase exists in the request, and a rule supports the label. A hand-labelled answer key measures accuracy. | 34 labelled requests, `npm test`, live panel in the app (see [Accuracy](#accuracy)). |
| 2 | Client-reply loop | A pasted reply resolves open items with quotes from the reply. Confirmed items are never downgraded. A change log lists every change. | `src/engine/replyLoop.ts`, tests in `engine.test.ts`, example reply in the app. |
| 3 | Ranked, channel-ready questions | Each decision has a 0–3 effect on scope, cost and timeline. Unclear items rank above the same item when Missing. Output formatted for email or chat. | `src/engine/questions.ts`, 18 tests (ranking, quoting, formats, export). User test target (4 of 5 testers would send them with minor edits) is **not yet measured**. |

## Accuracy

Measured against requests we labelled by hand. A **gap** is a decision the request leaves Unclear or Missing; it is **caught** when the tool does not call it Confirmed.

| | Tuning set (26) | Held-out set (8) |
|---|---|---|
| Invented quotes (target 0) | 0 | 0 |
| Known gaps caught (target ≥ 80%) | 295 of 295 | 89 of 89 |
| Exact label correct | 390 of 390 | 119 of 120 |
| Gaps wrongly called Confirmed | 0 | 0 |

Read these honestly:

- The **tuning set** was used to fix the rules, so its score is flattering.
- The **held-out set** was written after tuning and is the fairer estimate. One rule (hedge words stop at a comma) was fixed after a miss there, so it is not fully unseen. One miss remains: "Let us catch up soon." is read as an unclear deadline.
- Both sets are small and written by the team. This is not a representative study.

Reproduce: `npm test`, `npm run accuracy`, `npm run accuracy:holdout`. The same numbers appear live in the app under "How accurate is the analysis?".

## Architecture

```
index.html ─ src/main.tsx ─ src/App.tsx                 UI, state, five steps
                              ├─ components/AccuracyPanel.tsx   live accuracy report
                              └─ engine/ (pure TypeScript, no DOM)
                                   ruleEngine.ts       findOne / analyze: existence + support checks, hedge handling
                                   replyLoop.ts        apply a client reply to open findings
                                   questions.ts        scoring, ranking, email/chat formatting
                                   checklist.ts        merge Confirmed items into the user's editable checklist
                                   exportMarkdown.ts   Markdown output
                                   evaluate.ts         accuracy metrics for the answer keys
src/data/
  decisionsAndRules.ts   13 decisions + deliverable + style: regexes, questions, sample requests
  answerKey.ts           26 hand-labelled requests (tuning)
  holdoutKey.ts          8 hand-labelled requests (held-out)
scripts/report.ts        prints accuracy to the terminal
```

The engine has no React or DOM code, so it can be tested on its own and could later run on a server.

### Main technical decisions

- **Rules, not an LLM, by default.** A language model can fill gaps fluently, which is exactly the failure we are fixing. Regex rules are predictable, explainable ("this phrase matched this rule") and run offline. The cost is that unusual phrasing can be missed or misread, and we say so in the app.
- **Two checks on every finding.** `exists()` requires the phrase to appear in the pasted text. `supports()` requires the rule for that decision to accept the phrase. If either fails, the item reads Missing, never Confirmed.
- **Hedges are local.** Words like "maybe", "not sure" or "around" only downgrade a phrase when they sit just before or after it, within the same clause. A hedge in an earlier sentence or after a comma does not. This was tuned on the answer keys.
- **Absence is not a finding.** Missing means "not mentioned". Style is only listed when the client used vague style words.
- **Everything the user sees is editable, and nothing is sent.** The tool drafts; a person decides.

## Run it

Requires Node.js 20 or later.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 58 tests
npm run build      # type-check and production build into dist/
npm run accuracy          # accuracy on the tuning set
npm run accuracy:holdout  # accuracy on the held-out set
```

## Tests

`npm test` runs 58 Vitest tests:

- accuracy thresholds on both answer keys (0 invented quotes, ≥ 80% gaps caught, ≥ 90% exact labels, 0 gaps called Confirmed);
- regression tests for each bug we found ("Maybe 2" read as a date, "complete" read as a definition of done, a "mobile app" read as mobile-friendly, and others);
- reply loop (quotes come from the reply, nothing is downgraded, an unrelated reply changes nothing);
- question ranking, quoting, channel formats and Markdown export;
- checklist merging (user edits and removals survive).

## Accessibility

Target WCAG 2.2 AA. axe-core found no violations on all five steps in light and dark mode. See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for what was checked, how to repeat it and what was **not** tested (no real screen-reader or assistive-technology user testing yet).

## Responsible design

- **Privacy.** The pasted text is processed in the browser and kept only in memory; it is not stored, logged or sent anywhere. Fonts are bundled with the site, so the page contacts no third party. The only thing saved in the browser is the light/dark choice, and only after the user changes it; otherwise the page follows the computer's setting.
- **Security.** No backend and no secrets. Input is limited to 3,000 characters, and pasted text is rendered as plain text by React (no `dangerouslySetInnerHTML`).
- **Human oversight.** Every field and question is editable and shows its source phrase. Nothing is sent to the client automatically. Every output carries "Draft for your review, not a contract."
- **Honesty.** Only the client's words count as Confirmed. Text the user types is labelled as theirs in every output. The app never presents a guess as fact: unresolved fields say "To be confirmed", and the accuracy panel lists known misses and limits.

## Libraries, tools and disclosure

| Item | Use | Licence |
|---|---|---|
| React 18.3, React DOM | UI | MIT |
| Vite 6, @vitejs/plugin-react | Dev server and build | MIT |
| Tailwind CSS 4 (@tailwindcss/vite) | Styling | MIT |
| TypeScript 5.9 | Types | Apache-2.0 |
| Vitest 5 | Tests | MIT |
| axe-core 4.14 (dev only) | Accessibility audit | MPL-2.0 |
| tsx (dev only) | Runs `scripts/report.ts` | MIT |
| Inter, Source Serif 4 (via @fontsource, bundled) | Typefaces | SIL OFL |

**No AI model, API, dataset or external service is used by the product.** All analysis is rule-based code in `src/engine` and `src/data`.

**AI-assisted development.** AI tools were used to build this project:

- The first version of the app (the UI skeleton, the rule engine core and the sample rules) was generated by an AI tool. _Team: confirm which tool and when, and keep your commit history consistent with the build-window rules._
- Later work was done with Claude Code (Anthropic) during Round 2: fixes to the rules, the answer keys, tests, question ranking, Markdown export, the two-pane layout, the editable checklist, the accessibility pass, the accuracy panel and this README. The team reviewed and tested the results.
- The Round 1 plan was drafted with an AI assistant (Claude) and reviewed by both team members.

Templates, boilerplate and generated code are not hidden: anything not written by hand was produced by the tools above.

## Plan versus build

| Planned in Round 1 | Status |
|---|---|
| Paste, review with quotes, brief, checklist, ranked questions, copy | Done |
| Edit and copy outputs; Markdown download | Done |
| Client-reply loop with change log | Done. Only one scripted reply is built in; the plan's "three requests with scripted replies" demo is not complete. |
| Vitest on 20+ requests with an answer key | Done (34 requests) |
| Character limit and clear loading, empty, error and success states | Character limit and status messages done. There is no loading state because analysis is instant. |
| Two panes: request beside the review | Done on desktop; stacked on phones |
| Accessibility: text and icons as well as colour, keyboard, contrast | Done and audited with axe. No screen-reader test yet. |
| Optional opt-in AI layer, masking of emails, phones, links and amounts | **Not built.** Our cut line removed it first. The product is rules-only. |
| Rate limiting, server-side key | Not applicable without a server or AI layer. |
| "A finding that fails the existence check is discarded and never shown as Missing" | Differs: such a finding is shown as Missing, so every decision keeps a row. It is never shown as Confirmed. |
| Test with 5+ users; chatbot comparison | **Not done yet.** See below. |
| Deployed link and public repository | _To do_ |

## Evidence still to add

Materials are ready in [docs/testing](docs/testing): the [user test plan](docs/testing/USER_TEST_PLAN.md) with the questions to ask, the [chatbot comparison protocol](docs/testing/CHATBOT_COMPARISON.md), and blank result sheets. After filling the sheets, `npm run summarise` prints the counts.

These need real people and cannot be generated:

- [ ] **User testing.** 5 or more users try the tool on a real or realistic request. Record who (role), the task, what went wrong, and answers to: "Would you send these questions with minor edits?" (target 4 of 5).
- [ ] **Chatbot comparison.** Paste the three sample requests into a general chatbot, ask for a project brief, and count the details it invents that the request never stated.
- [ ] **Larger held-out set.** Add 10 or more requests (for example from your audit sources) to `src/data/holdoutKey.ts`, label them before running, and do not tune the rules afterwards.

## Known limitations

- English only. Rules match words and patterns, so unusual phrasing, slang, typos and other languages can be missed or misread (for example "Let us catch up soon." is read as a vague deadline).
- It does not understand the whole request. It checks 13 standard decisions plus deliverable and style, and does not catch contradictions between sentences.
- Highlights are by exact phrase. A phrase repeated in the request is highlighted everywhere.
- Accuracy numbers come from small, team-written sets.

## Roadmap

1. Larger and independently written answer keys; report accuracy per decision.
2. Screen-reader and assistive-technology user testing.
3. Optional, opt-in AI suggestions that can only propose findings and must pass the same two checks, with masking of personal details.
4. More languages (starting with Hindi), and import from email and chat exports.
5. Save and compare briefs across versions of a request.

## Team and contributions

| Member | Role in the plan | What they actually did |
|---|---|---|
| Dinakaran S | Research and front end | _Fill in: specific files, features, research and tests you personally did._ |
| Siddhartha | Analysis engine and back end | _Fill in: specific files, features, research and tests you personally did._ |

Judges may ask any team member to explain any part of the code. Both members should be able to walk through `ruleEngine.ts`, `replyLoop.ts` and `questions.ts`.
