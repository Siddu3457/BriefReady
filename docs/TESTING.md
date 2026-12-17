# BriefReady: testing details

All numbers below were produced by running the commands on a fresh clone of `main` on 17 December 2026 (Node 22, npm 10). Run them yourself; they need no keys.

```bash
npm ci
npm test                  # unit and accuracy tests
npx playwright install chromium   # once
npm run e2e               # browser tests
npm run accuracy          # English tuning set
npm run accuracy:holdout  # English held-out set
npm run accuracy:hindi    # Hindi/Hinglish tuning and held-out sets
npm run summarise         # counts from the filled-in user test and chatbot sheets
npm run build             # type-check and production build
```

## 1. Automated tests (Vitest)

**239 tests in 18 files, all passing.**

| File | Tests | What it covers |
|---|---|---|
| `src/engine/thread.test.ts` | 78 | Splitting WhatsApp (iPhone and Android), email threads and plain chats; ordering; contradictions and possible changes on the 11 labelled sample threads; equivalent values (₹50,000 = Rs 50k) not flagged |
| `src/engine/engine.test.ts` | 25 | Accuracy thresholds on the English answer keys (0 invented quotes, ≥ 80% gaps caught, ≥ 90% exact labels, 0 gaps called Confirmed), regression tests for each rule bug found, reply loop |
| `src/engine/hindi.test.ts` | 21 | Hindi and Hinglish rules, hedges and negation, thresholds on the Hindi answer keys |
| `src/engine/questions.test.ts` | 20 | Ranking, quoting the client's words, email and chat formats, Markdown export |
| `src/lib/reliability.test.ts` | 18 | Wordless or binary input, work kept across a refresh, database and AI requests that never answer, AI error pages, the AI length limit, an empty `AI_RATE_LIMIT` meaning the default |
| `src/lib/ai.test.ts` | 16 | AI suggestions kept only when the quote is in the message; Team agreement; model ranking; the server route with faked provider replies (off without keys, keys never returned, free models only, fallback when busy, Team mode, input validation, sign-in required) |
| `src/lib/pii.test.ts` | 13 | Masking emails, links, phones, amounts, cards, IDs and PAN, and restoring them; the per-user AI rate limit (429 over the limit, window reset, `AI_RATE_LIMIT=0`) |
| `src/engine/briefFields.test.ts` | 10 | Where a brief field comes from (client's words, To be confirmed, Added by you) and that exports never pass the user's text off as the client's |
| `src/lib/clients.test.ts` | 7 | Client form checks, row conversion, and spotting a missing database update |
| `src/engine/checklist.test.ts` | 5 | Checklist merging; user edits and removals survive |
| `src/lib/chatFile.test.ts` | 4 | Reading WhatsApp .zip and text uploads, and clear errors |
| `src/components/PrintBrief.test.ts` | 3 | PDF file name from the brief title and client |
| `src/legal/content.test.ts` | 3 | Privacy and Terms pages: script-free HTML, working links, what is stored and what goes to AI |
| `src/lib/briefs.test.ts` | 3 | Brief status, and hiding the buttons when the database has no status column |
| `src/lib/fieldOptions.test.ts` | 3 | Quick-pick options for brief fields |
| `src/lib/supabase.test.ts` | 3 | The Google button shows only when Google is enabled in Supabase |
| `src/lib/validate.test.ts` | 3 | Sign-in form checks and error wording |
| `server/bundle.test.ts` | 1 | Fails if the committed `api/ai.js` (what Vercel runs) does not match a fresh build of its source |

The tests do not call Supabase or any AI provider; those are faked.

## 2. Accuracy harness (answer keys)

A **gap** is a decision the request leaves Unclear or Missing; it is **caught** when the tool does not call it Confirmed.

| Set | Requests | Invented quotes | Gaps caught | Exact labels | Gaps wrongly Confirmed |
|---|---|---|---|---|---|
| English tuning | 26 | 0 | 295 / 295 | 390 / 390 | 0 |
| English held-out | 8 | 0 | 89 / 89 | 119 / 120 | 0 |
| Hindi/Hinglish tuning | 31 | 0 | 358 / 358 | 465 / 465 | 0 |
| Hindi/Hinglish held-out | 10 | 0 | 117 / 118 | 140 / 150 | 1 |

Remaining misses, as the harness prints them:

- English held-out: `h-chatty` deadline expected Missing, got Unclear ("soon").
- Hindi held-out: `hn-tuition` pages wrongly Confirmed ("chaar page" from "Teen-chaar page"); `hn-jewellery` and `hn-yoga` deadlines not seen as unclear; `hn-yoga` brand assets missed; `hn-dev-photos` content read as unclear and mobile missed; `hn-brochure` budget read as unclear ("8 hazaar"); `hn-portal` deliverable missed and maintenance read as unclear; `hn-premium` budget not seen as unclear.

Honest limits: the tuning sets were used to write the rules, so their scores are flattering. The held-out sets are small and were written by the team and the project's AI assistant, not by independent people. The Hindi and Hinglish messages have not been checked by a native speaker.

## 3. AI second opinion evaluation

`npm run eval:ai` (needs `GEMINI_API_KEY`, uses quota). Results and method: [AI_EVALUATION.md](AI_EVALUATION.md) and the first run in [AI_EVALUATION_run1.md](AI_EVALUATION_run1.md). Summary: on 15 messy messages, rules 70%, rules plus AI 100% (14 fixes, 1 break); on 34 clean messages the AI only adds false alarms (9). The prompt was tuned on the same messages, so the second run is optimistic. Groq and OpenRouter were not run live.

## 4. Chatbot comparison

Protocol: [testing/CHATBOT_COMPARISON.md](testing/CHATBOT_COMPARISON.md). Results: [testing/CHATBOT_RESULTS.md](testing/CHATBOT_RESULTS.md), transcripts in `testing/transcripts/`. `npm run summarise` currently prints: two Gemini models with a plain prompt invented 21 and 20 details over 3 requests; with a "do not guess" prompt, 0; BriefReady, 0 invented quotes, 7 Confirmed items and 38 fields left "To be confirmed". Single rater, 3 requests.

## 5. Accessibility

See [ACCESSIBILITY.md](ACCESSIBILITY.md): axe-core with no violations on the audited screens in light and dark mode, Lighthouse Accessibility 100 on the welcome page, demo and sign-up, checks at 375px. No screen-reader or assistive-technology user test yet.

## 6. Browser end-to-end tests (Playwright)

**17 tests in 2 files, all passing** (`npm run e2e`, 27 seconds). `playwright.config.ts` starts two local dev servers: one in guest mode, and one pointed at a fake Supabase address that the tests answer themselves, so nothing touches a real database or AI provider.

- `e2e/reliability.e2e.ts`: the main journey; empty and wordless input; Devanagari text; a refresh mid-journey and on the Paste screen keeps the work; double clicks on Next and Back move one step; the same reply twice; a non-chat or empty file is refused; a long chat is cut to the limit and says so; AI rate limit, timeout and offline errors show a message and the button comes back; a whole conversation goes to the AI in one request even when sent twice quickly.
- `e2e/accounts.e2e.ts`: saving twice; a conversation over 3,000 characters saves with its original text cut to 3,000 and a message; My briefs and Clients that fail to load show the error and Try again; a database that never answers ends with a message, not an endless spinner.

They are not yet run automatically in CI (there is no workflow in `.github/`).

## 7. Manual checks

**Fresh-clone check (17 December 2026, this document's author):** cloned the repository into an empty folder and followed the README with no `.env.local`: `npm ci`, `npm test`, `npm run build`, `npm run e2e`, `npm run dev` and `npx vite preview`. In headless Chromium the home page loaded, a pasted request went to Review, `#/demo` opened, and the console had no errors. `GET /api/ai` answered with all providers "not connected", `POST /api/ai` answered "AI assist is not set up on this site.", and `/privacy` served the static page.

**Live site, signed-in journeys:** **[Team to fill in: which journeys were checked on https://brief-ready-livid-iota.vercel.app while signed in (sign-up, Google, save, status, clients, AI second opinion, delete account), on what date, and what broke.]**

## 8. User testing

**Not done yet.** The kit is ready: [USER_TEST_KIT.md](testing/USER_TEST_KIT.md) (facilitator script), [TESTER_TASKS.md](testing/TESTER_TASKS.md), [OBSERVER_SHEET.md](testing/OBSERVER_SHEET.md), [USER_TEST_SUMMARY_TEMPLATE.md](testing/USER_TEST_SUMMARY_TEMPLATE.md) and the plan in [USER_TEST_PLAN.md](testing/USER_TEST_PLAN.md). The results sheet `testing/user-test-results.csv` has a header and no rows, and `npm run summarise` prints "User tests: no rows yet." Target: 5 or more testers, 4 of 5 would send the questions with minor edits. **[Team to fill in after sessions.]**
