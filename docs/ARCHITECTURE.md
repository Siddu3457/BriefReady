# BriefReady: technical architecture and implementation

This is the technical summary for Round 3. It describes the code on `main` as it is. For setup steps see the [README](../README.md#run-it).

## In one paragraph

BriefReady is a single-page React app. The analysis is plain TypeScript rules that run **in the browser**, with no server and no AI. Two optional services sit around it: **Supabase** (sign-in and saved briefs, protected by Row Level Security) and one serverless route, **`/api/ai`**, which holds the AI provider keys and gives an optional second opinion and message polish. With no environment variables set, the app runs as a complete guest tool and makes no network calls of its own.

```
 Browser (Vite + React 18 + TypeScript + Tailwind 4)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ App.tsx: hash router, sign-in gate, theme                            │
 │  ├─ Workspace.tsx: Paste → Review → Brief → Ask → Update             │
 │  │    └─ src/engine (pure TS, no DOM)  ← src/data (rules, answer keys)│
 │  ├─ pages/: Landing, AuthPages, Account (My briefs), Clients,        │
 │  │          ClientPage, AiSettings, Legal                            │
 │  └─ lib/: supabase (lazy), auth, briefs, clients, ai, pii, chatFile  │
 └───────────────┬─────────────────────────────────┬────────────────────┘
                 │ only when signed in             │ only when the user presses an AI button
                 ▼                                 ▼
   Supabase (Auth + Postgres + RLS)        /api/ai  (Vercel: api/ai.js, Netlify: functions/ai.mts,
   tables: briefs, clients                          dev: Vite middleware; all call netlify/lib/aiCore.ts)
                                                   │  checks the Supabase token, rate limit, masks PII again
                                                   ▼
                                     Gemini / Groq / OpenRouter (free models only)
```

## Source layout

| Path | What it holds |
|---|---|
| `index.html`, `src/main.tsx`, `src/App.tsx` | Entry, hash routes (`#/`, `#/demo`, `#/login`, `#/account`, `#/clients`, `#/settings`, `#/about`, `#/privacy`, `#/terms`), sign-in gate, theme |
| `src/Workspace.tsx` | The five-step tool and its state (kept in memory only) |
| `src/engine/` | `ruleEngine.ts` (single-message analysis), `thread.ts` (whole conversations), `replyLoop.ts` (client reply), `questions.ts` (ranking and email/chat format), `checklist.ts`, `briefFields.ts`, `exportMarkdown.ts`, `evaluate.ts` (accuracy metrics) |
| `src/data/` | `decisionsAndRules.ts` (13 decisions plus deliverable and style), `hindiRules.ts`, answer keys (`answerKey.ts`, `holdoutKey.ts`, `hindiKey.ts`, `messyKey.ts`), `threadSamples.ts` |
| `src/lib/` | `supabase.ts` (lazy client), `auth.tsx`, `briefs.ts`, `clients.ts`, `snapshot.ts`, `draft.ts` (work kept across a refresh), `inputChecks.ts`, `ai.ts` (AI client and model ranking), `aiCheck.ts` (quote check on AI answers), `pii.ts` (masking), `chatFile.ts` (WhatsApp .txt/.zip and .eml reading), `router.ts`, `validate.ts`, `toast.tsx` |
| `src/components/` | Sidebar, Wayfinding, AiPanels, AccuracyPanel, PrintBrief, Select, StatusPicker, ClientForm, SetupNeeded and others |
| `src/legal/content.ts` | Privacy Policy and Terms text, used both in-app and as static `/privacy` and `/terms` pages |
| `netlify/lib/aiCore.ts` | All server logic for `/api/ai` (shared by every host) |
| `server/vercel.ts` → `api/ai.js` | Vercel adapter, bundled with esbuild by `npm run build:api`; the bundle is committed |
| `netlify/functions/ai.mts`, `netlify.toml` | The same route on Netlify |
| `e2e/`, `playwright.config.ts` | Playwright browser tests; two local dev servers, one in guest mode and one pointed at a fake Supabase address the tests answer themselves |
| `scripts/` | `report.ts` (accuracy), `ai-eval.ts` (AI vs rules), `chatbot-compare.ts`, `summarise-tests.ts` |
| `docs/supabase.sql` | The whole database schema, safe to run again |

## The rule engine (default path, no AI)

`analyze(text)` in `src/engine/ruleEngine.ts` runs one rule per decision (pages, features, deadline, budget, definition of done, content, revisions, approvals, brand assets, hosting, mobile, maintenance and accessibility, plus deliverable and style). Each rule has a `confirm` pattern and an optional `vague` pattern.

Every finding passes two checks before it is shown:

1. **`exists(quote, text)`**: the quoted phrase appears in the pasted text, character for character.
2. **`supports(rule, quote, label)`**: the rule for that decision accepts the phrase for that label.

If either fails, the decision reads **Missing**, never Confirmed. A `confirm` match becomes **Unclear** when a hedge word ("maybe", "around", "not sure", "shayad", "लगभग") sits next to it in the same clause (`isHedged`). English rules run first; a Hindi or Hinglish rule is used only when it confirms what English left open, or finds a vague mention where English found nothing, and the finding is then tagged `lang`.

- **Reply loop** (`replyLoop.ts`): a pasted client reply is analysed the same way; it can fill or upgrade open items with quotes from the reply but never downgrades a Confirmed item.
- **Questions** (`questions.ts`): each decision carries a 0–3 effect on scope, cost and timeline; Unclear ranks above Missing for the same decision; up to 8 questions, quoting the client's vague words, formatted for email or chat.
- **Conversations** (`thread.ts`): a WhatsApp export, email thread or `Name: text` chat is split into messages, ordered oldest first, analysed per message and merged. For budget, deadline, pages and revisions, two different Confirmed values are a **contradiction** (latest wins, user can switch), and a hedged later value is a **possible change**. Limits are in [CONVERSATIONS.md](CONVERSATIONS.md).

The engine has no React or DOM imports, so the same code runs in Vitest, in `scripts/report.ts` and inside the server bundle.

## The AI route (optional)

`handleAi()` in `netlify/lib/aiCore.ts`, in order:

1. **GET** returns which providers are connected (never the keys). `GET ?list=1` returns the live list of free models.
2. **Sign-in check.** When Supabase is configured, a POST (and the model list) must carry the user's Supabase access token. The server confirms it with Supabase `/auth/v1/user`; otherwise `401`.
3. **Rate limit.** A sliding one-hour window per user id, default 30 calls (`AI_RATE_LIMIT`; empty or unset means 30, `0` turns it off). Over the limit the route answers `429` with seconds to wait. The count is in server memory, so on serverless hosts it is a soft cap per warm instance, not an exact quota.
4. **Input limits.** Text up to 12,500 characters (`413` above that: the 12,000-character paste box plus room for masking placeholders), up to 12 questions of 400 characters, up to 3 models in Team mode.
5. **PII masking.** `maskPii()` (`src/lib/pii.ts`) swaps emails, links, card numbers, Aadhaar-style IDs, PAN, phone numbers and exact money amounts for placeholders such as `[email 1]`. The browser masks first (a “See what’s sent” toggle shows the result); the server masks again in case another client calls the route. Placeholders are put back in the answer with `unmaskPii()`. Names and street addresses are not detected.
6. **Model call.** Only free models of connected providers are allowed. Auto mode falls back to the next model when one is busy or fails.
7. **Quote check in the browser** (`aiCheck.ts`): an AI suggestion is kept only if its quote appears word for word in the message; it then waits for the user to press Accept.

Keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`) have no `VITE_` prefix, so Vite never puts them in the browser bundle. The server does not log or store the text.

**How `api/ai.js` is built.** Vercel runs files in `api/` as functions. `server/vercel.ts` reads the request body and calls `handleAi`; `npm run build:api` runs esbuild to bundle it with `aiCore.ts`, `pii.ts` and the rule data into one ESM file, `api/ai.js`, which is committed so the deploy does not depend on build order. After any change to `netlify/lib/aiCore.ts`, `server/vercel.ts`, `src/lib/pii.ts` or `src/data/decisionsAndRules.ts`, run `npm run build:api` and commit the result. `server/bundle.test.ts` rebuilds the bundle in memory during `npm test` and fails if the committed file is out of date. `vercel.json` gives the function 60 seconds because free models can be slow.

## Supabase: schema and Row Level Security

All in [`supabase.sql`](supabase.sql), written to be safe to run again.

| Table / function | Columns and rules |
|---|---|
| `briefs` | `id`, `user_id` (defaults to `auth.uid()`, cascades on user delete), `title` (1–120 chars), `brief` (jsonb snapshot), `original_text` (optional, ≤ 3,000 chars, saved only if the user ticks the box), `client_id` (optional), `status` (`draft`/`sent`/`approved`, default `draft`), `created_at` |
| `clients` | `id`, `user_id`, `name` (1–120), optional `email` (format-checked), `phone`, `company`, `notes` (≤ 2,000), `created_at` |
| `delete_my_account()` | `security definer` function that deletes only `auth.uid()`'s own login; briefs and clients go with it by cascade |

RLS is on for both tables. Each has select, insert, update and delete policies limited to `user_id = auth.uid()`, for the `authenticated` role only; `anon` has no grants. The brief insert and update policies also require that `client_id` is null or one of the same user's own clients, because a foreign key alone would skip RLS. The file ends with a two-account check to run in the SQL editor.

The app degrades gracefully when parts of the SQL have not been run: without `clients` the Clients screen asks for the database update, and without `status` the Draft/Sent/Approved buttons are hidden.

**Auth.** Supabase Auth with PKCE: email and password, magic link, password reset and Google. The Supabase library is loaded lazily and is left out of the build entirely when the two `VITE_` variables are empty. The Google button appears only when Supabase's public `/auth/v1/settings` says Google is enabled.

## State and privacy

- Work in progress (the pasted text, the brief, the current step, a client reply) is kept in this tab's `sessionStorage` (`src/lib/draft.ts`), so a refresh or accidental reload keeps it. It is never sent anywhere, closing the tab removes it, and signing out clears it. Saving to the account is still a separate, explicit step.
- `localStorage` holds only the theme, the first-visit flag and AI settings. `sessionStorage` briefly holds the current brief while Google sign-in leaves the page, and is cleared when read back.
- No analytics or trackers; fonts are bundled.
- Client details from the Clients feature never go to `/api/ai`.

## Deployment

- **Vercel (live):** framework Vite, build `npm run build`, output `dist`, function `api/ai.js`. `vercel.json` sets the function duration and rewrites `/privacy` and `/terms` to the static legal pages that `vite.config.ts` emits at build time. Pushes to `main` deploy to production.
- **Netlify (alternative):** `netlify.toml` builds the same way, sends `/api/ai` to `netlify/functions/ai.mts`, and sends other paths to `index.html`.
- **Local:** `npm run dev` mounts the same `handleAi` as Vite middleware at `/api/ai`, reading keys from `.env.local`.

`VITE_` variables are baked in at build time, so changing them needs a redeploy.

## Main design decisions

- **Rules by default, AI only as a suggestion.** The problem is tools that invent details; regex rules are predictable, explainable and offline. The cost is missed unusual phrasing, which is measured and disclosed (see [TESTING.md](TESTING.md)).
- **Absence is Missing, not a guess.** Unresolved fields read "To be confirmed" everywhere.
- **User text is labelled.** Anything the user types is marked "Added by you" in the UI and every export.
- **One shared server core.** Every host and the dev server run the same `aiCore.ts`, so behaviour and tests match.
