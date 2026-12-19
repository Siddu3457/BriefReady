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

**338 tests in 26 files, all passing** (run on 19 December 2026). Main areas, by file prefix:

- `src/engine/`: rules and accuracy thresholds, Hindi and Hinglish, conversations (`thread.test.ts`, 12 labelled threads), questions and Markdown export, brief fields, checklist, the client-reply loop, Deadline and Budget sanity checks.
- `src/lib/`: privacy masking and the per-user AI limit, the AI route with faked providers, reliability (bad input, refresh, timeouts), briefs (status, duplicate, search), clients, account deletion, tap-a-word picking, chat and email file reading, form checks.
- `src/components/`, `src/legal/`, `server/`: print view, save bar, Privacy and Terms pages, security headers, and `bundle.test.ts` (fails if the committed `api/ai.js` is older than its source).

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

**53 tests in 8 files, all passing** (`npm run e2e`, about 50 seconds; run on 19 December 2026). A layout test (`textarea-fit`) has been timing-sensitive on a busy machine; it passed in this run. `playwright.config.ts` starts two local dev servers: one in guest mode, and one pointed at a fake Supabase address that the tests answer themselves, so nothing touches a real database or AI provider.

- `e2e/reliability.e2e.ts`: the main journey; empty and wordless input; Devanagari text; a refresh mid-journey and on the Paste screen keeps the work; double clicks on Next and Back move one step; the same reply twice; a non-chat or empty file is refused; a long chat is cut to the limit and says so; AI rate limit, timeout and offline errors show a message and the button comes back; a whole conversation goes to the AI in one request even when sent twice quickly.
- `e2e/accounts.e2e.ts`: saving twice; a conversation over 3,000 characters saves with its original text cut to 3,000 and a message; My briefs and Clients that fail to load show the error and Try again; a database that never answers ends with a message, not an endless spinner.

They are not yet run automatically in CI (there is no workflow in `.github/`).

## 7. Manual checks

**Fresh-clone check (17 December 2026, this document's author):** cloned the repository into an empty folder and followed the README with no `.env.local`: `npm ci`, `npm test`, `npm run build`, `npm run e2e`, `npm run dev` and `npx vite preview`. In headless Chromium the home page loaded, a pasted request went to Review, `#/demo` opened, and the console had no errors. `GET /api/ai` answered with all providers "not connected", `POST /api/ai` answered "AI assist is not set up on this site.", and `/privacy` served the static page.

**Live site, signed-in journeys:** The team used the live site signed in during Round 3: sign-in, Google sign-in (a non-test Gmail, 18 December), saving a brief, Clients, My briefs (status, rename, duplicate, search and filter, updating a saved brief) and account deletion. The AI second opinion on the live site was not part of an automated test.

## 8. User testing

**Not run in Round 3; planned (see the roadmap).** The kit is ready: [USER_TEST_KIT.md](testing/USER_TEST_KIT.md) (facilitator script), [TESTER_TASKS.md](testing/TESTER_TASKS.md), [OBSERVER_SHEET.md](testing/OBSERVER_SHEET.md), [USER_TEST_SUMMARY_TEMPLATE.md](testing/USER_TEST_SUMMARY_TEMPLATE.md) and the plan in [USER_TEST_PLAN.md](testing/USER_TEST_PLAN.md). The results sheet `testing/user-test-results.csv` has a header and no rows, and `npm run summarise` prints "User tests: no rows yet." Target: 5 or more testers, 4 of 5 would send the questions with minor edits.
