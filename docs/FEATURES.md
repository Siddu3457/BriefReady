# BriefReady: complete feature list

Everything below is built and on `main`. Limits are stated next to each feature, not hidden. "Signed in" features need the Supabase setup in the [README](../README.md#accounts-optional); everything else works in a fresh checkout with no keys.

## Core journey (rule-based, runs in the browser)

| Step | Feature | Limits |
|---|---|---|
| 1 Paste | Paste a client message, **Paste from clipboard**, or pick a sample. Ctrl/⌘ + Enter submits. A one-line explanation and a dismissible three-step guide on first visit. | One message up to 3,000 characters; a conversation up to 12,000 |
| 1 Paste | **Upload chat or email**: WhatsApp export (.txt or .zip) or saved email (.txt, .eml), read in the browser, never uploaded | Unusual zip compression cannot be opened; upload the .txt instead |
| 2 Review | Each of 13 decisions (pages, features, deadline, budget, definition of done, content, revisions, approvals, brand assets, hosting, mobile, maintenance, accessibility) plus deliverable and style is labelled **Confirmed**, **Unclear** or **Missing**, with the client's exact words quoted | Word patterns: unusual phrasing, slang and typos can be missed |
| 2 Review | **Original message** card with every cited phrase underlined and numbered; click a quote to outline it | A repeated phrase is highlighted everywhere |
| 2 Review | **Did we miss something?**: select words in the message and confirm them against a decision | |
| 3 Brief | Editable brief, grouped Confirmed / Needs confirming / Not yet stated; quick-pick options for common answers; open fields read "To be confirmed" | |
| 3 Brief | Deliverables checklist from Confirmed items only; edit, tick, add, remove | |
| 3 Brief | Anything the user types is labelled **Added by you** on screen and in every export | |
| 3 Brief | Copy as Markdown, download `.md`, **Print / PDF** a one-page client-ready brief | |
| 4 Ask | Up to 8 questions ranked by effect on scope, cost and timeline, quoting the client's vague words; edit or untick; Email or Chat format; copy, download or print | Ranking is a fixed 0–3 score per decision, not learned |
| 5 Update | Paste the client's reply: open items it answers are filled with quotes from the reply; before/after card and completeness change; Confirmed items are never downgraded | Only one built-in example reply |
| All | Sidebar with the five steps, mobile menu and step bar, sticky Back / next-outcome bar | |
| All | **Holds up under normal misuse**: work and step kept across a refresh (this tab only); double clicks move one step; empty, wordless or binary input and non-chat files get a clear message; database or AI requests that fail or never answer end with a message and Try again, not an endless spinner | |

## The three Round 2 commitments (delivered for Round 3)

| # | Commitment | What is built | Details |
|---|---|---|---|
| 1 | **Privacy masking before AI**, plus a per-user AI limit | Emails, links, phone numbers, exact amounts, card numbers, Aadhaar-style IDs and PAN are replaced with placeholders in the browser and again on the server. **See what’s sent** shows exactly what the AI will get; nothing is sent until the AI button is pressed. Real values are restored in the answer. Per-user limit of 30 AI calls an hour (`AI_RATE_LIMIT`). | Names and street addresses are not detected. The limit is a soft in-memory cap per server instance. `src/lib/pii.ts`, 13 tests |
| 2 | **Hindi and Hinglish** | Devanagari and Latin-script Hindi rules for the same decisions; Hindi hedge and negation words; findings tagged **Hindi rule** / **Hinglish rule**; a separate labelled answer key with a held-out set | Held-out exact labels 140 of 150, 1 gap wrongly Confirmed. Messages were written by the project's AI assistant and **not checked by a native speaker**. `src/data/hindiRules.ts`, 21 tests |
| 3 | **Whole-conversation analysis** | WhatsApp (iPhone and Android formats), email threads and `Name: text` chats are split into messages, analysed per message and merged. Contradictions in budget, deadline, pages and revisions are flagged; latest wins, with "Use this instead" to switch; hedged later values are flagged as possible changes. The user can choose whose messages count. | Only those four decisions are compared; a date and a duration are never compared; only the first amount or date in a message is read. See [CONVERSATIONS.md](CONVERSATIONS.md). `src/engine/thread.ts`, 78 tests |

## Optional AI assist (server-side, opt-in)

- **AI second opinion** on Review: suggestions kept only if the quote is word for word in the message; each waits for **Accept** and is marked "Accepted from AI"; dropped suggestions are counted.
- **Polish with AI** on Ask: a friendlier email or chat draft as a separate, editable text that names its model; the prompt forbids adding prices, dates or promises.
- **AI settings** (`#/settings`): providers Google Gemini, Groq and OpenRouter (free models only), live free-model list with search, "best for review / writing" marks, modes **Auto** (falls back to the next model), **Choose** and **Team** (up to 3 models side by side, with agreement counts).
- Limit: the AI can raise false alarms on clean messages (see [AI_EVALUATION.md](AI_EVALUATION.md)). Groq and OpenRouter have not been run live.

## Accounts and saved work (signed in)

- Sign up, sign in, magic link, password reset and **Continue with Google** (Supabase Auth, PKCE). Clear messages for expired links, links opened in another browser and already-registered emails.
- The Google consent screen is published, so any Google account can sign in. The Sign in page also shows a **demo login** (`demo@briefready.app` / `BriefReady-Demo-2026`).
- **Save** a brief; the original request text is always saved with it (up to 3,000 characters).
- **My briefs**: list, open, rename, delete; status **Draft / Sent / Approved** in one click.
- **Clients**: name plus optional email, phone, company and notes; pick a client when saving or move a brief later; one page per client with its briefs. Client details are never sent to the AI.
- **Delete my account** with all its data.
- Row Level Security on every table: each user can only read and change their own rows.

## Access, demo and guest mode

- **Demo sample page** (`#/demo`, not linked from the welcome page; judges use the demo login on the sign-in page): opens on a sample with Confirmed quotes and lets visitors switch samples (including Hinglish and a WhatsApp thread), through Review, Brief, Ask and Update with no account; skips AI and saving. The five-step bar shows on desktop too.
- When accounts are set up, the tools and `/api/ai` need a sign-in. When they are not (fresh checkout), the whole app is an open guest tool.

## Quality, honesty and accessibility

- **Method and accuracy** panel in the app with live scores from the answer keys and the known misses.
- Status is always colour plus icon plus word; keyboard use throughout; reduced motion turns off animation; light and dark theme; tested at 375px and desktop widths. axe-core found no violations on the audited screens (see [ACCESSIBILITY.md](ACCESSIBILITY.md)). No screen-reader user test yet.
- Privacy Policy and Terms, in-app (`#/privacy`, `#/terms`) and as plain HTML at `/privacy` and `/terms`.
- No analytics or trackers; fonts are bundled; pasted text is kept in memory only.

## Not built, or only partly built (declared)

- **User testing with 5+ people**: the kit is ready in [docs/testing](testing/), but no sessions have been recorded yet.
- Automated browser tests (16, Playwright) exist but are not yet run automatically on every change (no CI workflow).
- The database keeps at most 3,000 characters of the original request text. Saving a longer conversation still works: the brief is saved in full, the first 3,000 characters of the original text are kept, and the app says so before and after saving.
- No contradiction checks within a single message, or for decisions other than budget, deadline, pages and revisions.
- No languages beyond English, Hindi and Hinglish.
- The AI rate limit is not an exact, database-backed quota.
- Work in progress survives a refresh but not closing the tab, unless it is saved to an account.
