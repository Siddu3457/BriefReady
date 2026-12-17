# Reliability: what a judge can try, and what happens

Checked on 17 Dec 2026 against `main` at commit `f410495` (PR 17 and PR 19 merged), which is what
https://brief-ready-livid-iota.vercel.app serves.

## Test counts

| Suite | Command | Result |
|---|---|---|
| Unit tests (Vitest, 20 files) | `npm test` | **258 of 258 pass** |
| End-to-end tests (Playwright, 3 files) | `npm run e2e` | **28 of 28 pass** |
| Live-site checks (Playwright against the real URL) | see below | **12 of 12 pass** |

The end-to-end tests run two local servers, one with no accounts and one pointed at a fake database
that the tests answer themselves, so failure cases (database down, AI errors) can be tested without
touching real servers. AI answers in tests are always faked: no real provider is called.

## Bad input and misuse

| What a judge might try | What happens | Where it is tested |
|---|---|---|
| Press Check with nothing typed | The button is disabled until there is text | e2e: *empty and wordless input are refused* |
| Paste only symbols and numbers (`!!!! #### 1234`) | Refused with "no words in it"; stays on Paste | e2e: same test |
| Paste gibberish (`asdf qwerty`) | Review opens and says nothing matched a project detail, so every item is Missing | e2e: *text with nothing to find says so* |
| Paste Hindi in Devanagari | Checked by the Hindi/Hinglish rules | e2e: *Devanagari text is checked* |
| Paste a huge message | The box stops at 12,000 characters and shows a counter | `maxLength` on the box; e2e upload test |
| Upload a huge chat export | Cut to the first 12,000 characters, with a message saying so | e2e: *a long chat upload is cut to the limit* |
| Upload a photo or other non-text file | Refused: "is not a chat or email text file" | e2e: *a file that is not a chat is refused* |
| Upload an empty file | Refused: "That file is empty" | e2e: same test |
| Double-click Next or Back | Moves exactly one step | e2e + live demo |
| Paste the same client reply twice | Says it is already in the brief; the list of changes is kept | e2e: *the same reply twice* |
| Click Save twice quickly | One brief is saved, not two | e2e: *saving twice quickly saves one brief* |
| Send a whole conversation to the AI twice quickly | One AI request, not two | e2e: *a whole conversation goes to the AI in one request* |
| Refresh in the middle of the work | The brief and the current step come back | e2e: *a refresh keeps the work and the step* |
| Refresh while half-way through typing | The typed text comes back | e2e: *a refresh on the paste screen* |
| Refresh on the demo | The demo reopens on its sample (by design: the demo is a fixed sample and is not kept) | live demo |
| Very long conversation saved to an account | Saved with the original text cut to 3,000 characters, not refused | e2e |
| AI provider fails or is busy | Clear message, the rules result stays, a Try again button | e2e: *AI errors show a clear message* |
| Database fails to load My briefs or Clients | Error message with Try again, never a blank list | e2e |
| Database never answers | Ends with a message, never a spinner for ever | e2e |
| Open the tool without signing in | Sent to Sign in | live |

## Checks on the live site

Run with Playwright against https://brief-ready-livid-iota.vercel.app on 17 Dec 2026, signed out.

| Check | Result |
|---|---|
| Demo opens on Review with the salon sample | Pass |
| Double-click "Build my brief" moves one step | Pass |
| Refresh on the demo reopens the sample cleanly | Pass |
| Double-click Back moves one step | Pass |
| Clicking four samples in quick succession ends on the last one (WhatsApp thread) | Pass |
| Hinglish sample is analysed | Pass |
| Walk through all five steps to Update | Pass |
| No page errors in the browser console during the run | Pass |
| `/#/app` while signed out goes to Sign in | Pass |
| `POST /api/ai` without signing in | Pass: refused with 401 |
| `POST /api/ai` with a 2 MB body | Pass: refused with 413 |
| `POST /api/ai` with broken JSON | Pass: refused with 400 |

The live site also sends security headers on every page: Content-Security-Policy (scripts only from
the site itself, no framing), Strict-Transport-Security, X-Frame-Options DENY, X-Content-Type-Options
nosniff, Referrer-Policy and Permissions-Policy (camera, microphone, location and payment off).
Landing, demo, sign-in, sign-up, privacy and terms load with no Content-Security-Policy errors.

## How to repeat

```bash
npm ci
npm test                      # unit tests
npx playwright install chromium   # once
npm run e2e                   # end-to-end tests
```
