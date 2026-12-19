# BriefReady

Paste a client's project request. BriefReady shows what is **Confirmed**, what is **Unclear** and what is **Missing**, quotes the client's own words as evidence, and produces an editable brief, a deliverables checklist and a ranked list of questions to send back.

> Team **No Guess Work** (Dinakaran S, Siddhartha) · CodeEncoders · Round 2: The Build · Round 3: the finished product

**Live demo:** https://brief-ready-livid-iota.vercel.app (sign in with the demo login shown on the Sign in page: `demo@briefready.app` / `BriefReady-Demo-2026`)  
**Repository:** https://github.com/Siddu3457/BriefReady

The main analysis runs in the browser with fixed rules. An optional AI second opinion and message polish use Google Gemini through a server-side function, only when you press them. The demo needs no account. On the live site the tools need a free sign-in (email and password, or Google). Nothing a user pastes is sent anywhere or stored, unless they choose to sign in and press **Save**. Accounts are optional: see [Accounts](#accounts-optional).

**Documentation:** [Run it](#run-it) (clone and run in five minutes) · [Features](docs/FEATURES.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Roadmap](docs/ROADMAP.md) · [Conversations](docs/CONVERSATIONS.md) · [Accessibility](docs/ACCESSIBILITY.md) · [AI evaluation](docs/AI_EVALUATION.md) · [Database SQL](docs/supabase.sql)

## Screenshots

| | |
|---|---|
| ![Welcome page](docs/screenshots/01-welcome.jpg) **Welcome** | ![Sign up](docs/screenshots/02-sign-up.jpg) **Sign up**, with glass bubbles |
| ![Paste](docs/screenshots/03-paste.jpg) **Paste** the client’s message | ![Review](docs/screenshots/04-review.jpg) **Review**, with AI second opinion |
| ![Brief](docs/screenshots/05-brief.jpg) **Brief**, with quick-pick options | ![Ask](docs/screenshots/06-ask.jpg) **Ask**, ranked questions |
| ![Update](docs/screenshots/07-update.jpg) **Update**, what the reply changed | |

The tool screens were captured with accounts switched off (guest mode) on a 1440px-wide window. Not shown: AI settings, My briefs and the dark theme, which look the same in style.

## The problem

Requests like "Build a modern website quickly." leave out the pages, features, content, deadline and definition of done. Builder and client then expect different things. Tools that fill the gaps invent details as if the client had said them. BriefReady does the opposite: a point is only **Confirmed** when an exact phrase from the request, backed by a rule, proves it. Everything else reads **To be confirmed**.

## How it works

1. **Paste.** The home page (`#/`) is the tool. A calm greeting, “Hello, what’s the client asking for?”, sits above one floating box. Paste a message (up to 3,000 characters for one message, or 12,000 for a whole conversation), use **Paste from clipboard**, or pick a sample. Then press **Check this request →**, or Ctrl/⌘ + Enter. After a paste, focus moves to that button so Enter submits. You can also paste a whole WhatsApp chat or email thread, or press **Upload chat or email** to load a WhatsApp export (.txt or .zip) or a saved email (.txt, .eml). The file is read in the browser, never uploaded. A conversation is split into messages, each is checked with the same rules, and decisions the client stated two different ways (budget, deadline, pages, revisions) are flagged as contradictions, with the latest one winning. See [docs/CONVERSATIONS.md](docs/CONVERSATIONS.md). Hindi (Devanagari) and Hinglish messages work too: see [Hindi and Hinglish](#hindi-and-hinglish).
2. **Review.** The screen opens with one sentence, such as “9 of 15 items still need an answer.”, then three summary figures. An **Original message** card shows the client's words, with every cited phrase underlined (thin indigo = Confirmed, thin dotted = Unclear) and a small reference number that jumps to its finding. Below it, the findings are grouped as Confirmed, Unclear and Missing, each with its quoted proof. Click a “↳ quote” to outline that phrase in the message. The **Did we miss something?** panel lets you select words the tool missed and confirm them against a decision.
3. **Brief.** Fields are grouped, Confirmed first and then Needs confirming and Not yet stated, in two columns on desktop and one on mobile. Quiet text labels replace coloured badges. An editable brief (13 decisions plus deliverable and style) and a deliverables checklist built only from Confirmed items. Open fields show "To be confirmed" until you type in them. The checklist can be edited, ticked, added to and pruned. Copy it as Markdown, download a `.md` file, or **Print / PDF** a clean one-page brief. When signed in, **Save to my account** stores it. In **My briefs** and on each client's page, one click marks a saved brief **Draft**, **Sent** or **Approved**. Anything you type yourself is marked **Added by you** on screen and in every export ("added by you, not stated by the client"), never shown as the client's words, and its question on the Ask step starts unticked (you can still ask). If a client reply later answers a field you filled in, you choose between your text and the client's words.
4. **Ask.** Up to 8 questions, ranked by how much each answer changes scope, cost and timeline. Questions quote the client's vague wording ("You said “quickly”. What is the delivery date, and is it fixed?"). Edit or untick questions, choose Email or Chat format, then copy the message, download Markdown or print.
5. **Update.** Paste the client's reply. Open items that it answers are filled in with quotes from the reply. A before/after card shows each change, with the old and new label and quote, and how far the completeness count moved. When every key decision is confirmed, a short celebration plays (not with reduced motion).

A left sidebar lists the five steps (1 Paste → 2 Review → 3 Brief → 4 Ask → 5 Update) and shows where you are. You can click any step you have visited. On phones it becomes a menu, and a slim step bar appears above each result. A sticky bar at the bottom always offers **← Back** and the next outcome, for example **Build my brief →**. The accuracy report lives under **Method and accuracy** in the sidebar, and the explainer page under **How it works** (`#/about`).

If the tool missed something, select the words in the original message and confirm them against a decision. The item becomes Confirmed with your own quote.

## The three improvements (from our Round 1 plan)

| # | Improvement | What was built | Evidence |
|---|---|---|---|
| 1 | Verified-evidence engine | Every finding must pass two checks: the quoted phrase exists in the request, and a rule supports the label. A hand-labelled answer key measures accuracy. | 34 labelled requests, `npm test`, live panel in the app (see [Accuracy](#accuracy)). |
| 2 | Client-reply loop | A pasted reply resolves open items with quotes from the reply. Confirmed items are never downgraded. A change log lists every change. | `src/engine/replyLoop.ts`, tests in `engine.test.ts`, example reply in the app. |
| 3 | Ranked, channel-ready questions | Each decision has a 0–3 effect on scope, cost and timeline. Unclear items rank above the same item when Missing. Output formatted for email or chat. | `src/engine/questions.ts`, 18 tests (ranking, quoting, formats, export). User test target (4 of 5 testers would send them with minor edits) is **not yet measured**. |

## The three improvements named at Round 2 (delivered in Round 3)

| # | Improvement | What was built | Evidence |
|---|---|---|---|
| 1 | Privacy masking before AI, and a per-user AI limit | Emails, links, phone numbers, exact amounts, card numbers, Aadhaar-style IDs and PAN are masked in the browser and again on the server; **See what’s sent** shows exactly what the AI will get before you press the AI button; 30 AI calls per user per hour. | `src/lib/pii.ts`, `netlify/lib/aiCore.ts`, 13 tests in `src/lib/pii.test.ts`. See [Responsible design](#responsible-design). |
| 2 | Hindi and Hinglish | Devanagari and Latin-script Hindi rules with their own labelled tuning and held-out keys. | `src/data/hindiRules.ts`, `src/data/hindiKey.ts`, 21 tests, `npm run accuracy:hindi`. See [Hindi and Hinglish](#hindi-and-hinglish). |
| 3 | Whole-conversation analysis | WhatsApp exports, email threads and chats are split into messages and merged; contradictions in budget, deadline, pages and revisions are flagged, latest wins. | `src/engine/thread.ts`, 78 tests in `thread.test.ts`, [docs/CONVERSATIONS.md](docs/CONVERSATIONS.md). |

The full list of what is built, with its limits, is in [docs/FEATURES.md](docs/FEATURES.md).

## Design

The interface follows the calm, centred “ask anything” style of the Dribbble shot [Agentic - AI experience](https://dribbble.com/shots/27385153-Agentic-AI-experience) by Azmir Sheikh: a light grey frame, a white sidebar, a two-tone greeting and a floating input card. It is used as inspiration for layout and mood only. The text, icons, illustration and code are our own, and the font is the free Outfit family. The palette is light grey, white, near-black and one indigo accent, with a matching dark theme.

**Sign-in design.** The split-screen sign-up and sign-in layout (a glowing brand panel beside a clean form) is inspired by the Dribbble shot [Sign Up Page Design | SaaS Registration Screen UI](https://dribbble.com/shots/27857544-Sign-Up-Page-Design-SaaS-Registration-Screen-UI) by Rangan Mohanta Dibosh. The layout idea is the only thing used; the text, icons and styling are our own.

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

### Hindi and Hinglish

The engine also reads Hindi in Devanagari ("पांच पेज", "15 मार्च तक") and Hinglish, Hindi typed in Latin letters ("2 hafte mein", "Photos hum denge"). English rules run first; a Hindi or Hinglish rule (`src/data/hindiRules.ts`) is used only when it confirms what English left open, or finds a vague mention where English found nothing. Hindi doubt and negation words ("shayad", "लगभग", "नहीं", "pakka nahi") count as hedges. Quotes still pass the same existence check, and a finding from these rules is marked **Hindi rule** or **Hinglish rule** on the Review screen.

| | Hindi/Hinglish tuning (31) | Hindi/Hinglish held-out (10) |
|---|---|---|
| Invented quotes | 0 | 0 |
| Known gaps caught | 358 of 358 | 117 of 118 |
| Exact label correct, English rules only | 401 of 465 | 133 of 150 |
| Exact label correct, with Hindi/Hinglish rules | 465 of 465 | 140 of 150 |
| Gaps wrongly called Confirmed | 0 | 1 (0 with English rules only) |

How the sets were made: 21 messages were labelled and used to write the rules. A first held-out set of 10 was then written and scored 144 of 150. Its 6 misses were fixed with general patterns (content sent by "main"/"hamari team" with words in between, "maintenance har mahine", "domain le liya hai", "t-shirt ka design", flexibility phrases such as "thoda upar" read as a hedge even after a comma), so those 10 moved into the tuning set and a new held-out set of 10 was written after that freeze. The table shows the new held-out set, never used to tune.

Its 10 misses, as they are: "Teen-chaar page" (three or four pages) is wrongly Confirmed as "chaar page", which the English rules alone did not do; "दिवाली से पहले" and "Kal tak mil jaye toh best" are not seen as unclear deadlines; "Logo hamara ready hai" is not seen as brand assets; "मैं ... फ़ोटो और मेन्यू भेज दूंगा" is read as unclear content; "फ़ोन पर ठीक से दिखनी चाहिए" is not seen as a mobile requirement; "8 hazaar se zyada nahi" (a firm cap) is read as unclear; "सरकारी पोर्टल" is not seen as a deliverable; "रखरखाव एक साल तक" is read as unclear maintenance; "paise ki tension mat lo" is not seen as an unclear budget. All Hindi and Hinglish messages were written by the project's AI assistant and have not yet been checked by a native speaker.

Reproduce: `npm test`, `npm run accuracy`, `npm run accuracy:holdout`, `npm run accuracy:hindi`. The same numbers appear live in the app under **How it works** → "How accurate is the analysis?".

## Architecture

The full technical summary (data flow, the AI route step by step, the Supabase schema and RLS, deployment, how `api/ai.js` is built) is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The short map:

```
index.html ─ src/main.tsx ─ src/App.tsx            shell: top bar, hash routes, footer, theme
                              ├─ Workspace.tsx      the five steps (home = Paste)
                              ├─ pages/             Landing.tsx (the public welcome page, also How it works), AuthPages.tsx (sign in, sign up, reset, check email), Account.tsx (My briefs), Clients.tsx and ClientPage.tsx (client list and one client), AiSettings.tsx, Legal.tsx (privacy, terms)
                              ├─ components/        Arrow (arrows, idle pulse), Wayfinding (step bar, next bar), Sidebar (steps, tools, account), PublicBar and AuthLayout (welcome bar, split-screen sign-in),
                              │                     HeroArt (original SVG), HowItWorks (method dialog + AccuracyPanel), Meter, Confetti, PrintBrief, Icons
                              ├─ lib/               router (hash), auth + supabase (optional, lazy-loaded), briefs (CRUD),
                              │                     clients, snapshot (save/open a brief), ai + aiCheck (AI client, quote check), pii (masking),
                              │                     chatFile (WhatsApp/email upload), toast, validate
                              └─ engine/ (pure TypeScript, no DOM)
                                   ruleEngine.ts       findOne / analyze: existence + support checks, hedge handling
                                   thread.ts           whole conversations: split, merge, contradictions
                                   replyLoop.ts        apply a client reply to open findings
                                   questions.ts        scoring, ranking, email/chat formatting
                                   checklist.ts        merge Confirmed items into the user's editable checklist
                                   exportMarkdown.ts   Markdown output
                                   evaluate.ts         accuracy metrics for the answer keys
server/vercel.ts, api/ai.js   the AI route on Vercel (api/ai.js is the committed bundle)
netlify/                     the same route on Netlify (functions/ai.mts) and the shared logic (lib/aiCore.ts)
src/data/
  decisionsAndRules.ts   13 decisions + deliverable + style: regexes, questions, sample requests
  answerKey.ts           26 hand-labelled requests (tuning)
  holdoutKey.ts          8 hand-labelled requests (held-out)
  hindiRules.ts          Hindi (Devanagari) and Hinglish patterns for the same decisions
  hindiKey.ts            31 + 10 hand-labelled Hindi/Hinglish messages (tuning + held-out)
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

Requires **Node.js 20 or later** and npm (checked with Node 22 and npm 10). No accounts or keys are needed: with no `.env.local`, the app runs as a full guest tool with the AI buttons switched off.

```bash
git clone https://github.com/Siddu3457/BriefReady.git
cd BriefReady
npm ci             # installs exactly what package-lock.json lists (npm install also works)
npm run dev        # http://localhost:5173
```

Open http://localhost:5173 and paste a request, or press a sample. In a fresh checkout there is no sign-in screen, because accounts are off.

Other commands:

```bash
npm test                  # 239 Vitest tests (unit, regression, accuracy thresholds, api/ai.js drift check), a few seconds
npx playwright install chromium   # once, for the browser tests
npm run e2e               # 17 Playwright browser tests; starts its own local servers, no keys or database needed
npm run build             # type-check (tsc) and production build into dist/
npx vite preview          # serve dist/ at http://localhost:4173, with the same /api/ai route
npm run accuracy          # accuracy on the English tuning set
npm run accuracy:holdout  # accuracy on the English held-out set
npm run accuracy:hindi    # Hindi/Hinglish tuning and held-out sets
npm run summarise         # counts from the filled-in user test and chatbot sheets
npm run build:api         # rebuild api/ai.js (the Vercel AI route) after changing server code
npm run eval:ai           # AI vs rules evaluation; needs GEMINI_API_KEY and uses its quota
```

### Environment variables (all optional)

Copy `.env.example` to `.env.local` (git-ignored) and fill in only what you need, then restart `npm run dev`.

| Variable | Where it is used | What it does |
|---|---|---|
| `VITE_SUPABASE_URL` | Browser and AI route | Supabase Project URL (**Project Settings → API**). With this and the next one set, sign-in turns on and the tools need an account. |
| `VITE_SUPABASE_ANON_KEY` | Browser and AI route | Supabase **anon / publishable** key. Never the `service_role` key. |
| `GEMINI_API_KEY` | Server only | Turns on AI assist with Google Gemini free models. |
| `GEMINI_MODEL` | Server only | Default Gemini model; `gemini-3.8-flash` if empty. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Server only | Adds Groq free models; default `llama-3.3-70b-versatile`. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Server only | Adds OpenRouter `:free` models; default `openrouter/free`. |
| `AI_RATE_LIMIT` | Server only | AI calls per user per hour; default 30 (also when empty), `0` turns the limit off. |

`VITE_` variables are baked into the browser bundle at build time, so a change needs a restart locally or a redeploy online. The others never reach the browser.

To turn on accounts, also run the database SQL once: see [Accounts → Setup](#setup).

## AI assist (optional, free models)

The main check never needs AI. AI assist is an optional second opinion and a message polisher. It uses the **free tiers** of three providers, and each one is switched on by its own server-side key:

| Provider | Key | Default model | Free models listed |
|---|---|---|---|
| Google Gemini ([get a key](https://aistudio.google.com/app/apikey)) | `GEMINI_API_KEY` | `gemini-3.8-flash` | Gemini Flash, Flash-Lite and Gemma |
| Groq ([get a key](https://console.groq.com/keys)) | `GROQ_API_KEY` | `llama-3.3-70b-versatile` | all active chat models (free tier with rate limits) |
| OpenRouter ([get a key](https://openrouter.ai/keys)) | `OPENROUTER_API_KEY` | `openrouter/free` (its free-model router) | only models with `:free` and $0 pricing |

Gemini is Google's hosted model, not open source. Many Groq and OpenRouter models, such as Llama, Gemma, Qwen and GPT-OSS, are open-weight. `GEMINI_MODEL`, `GROQ_MODEL` and `OPENROUTER_MODEL` change the defaults.

**AI settings (`#/settings`, the gear icon in the top bar)**
- **Providers.** Each is shown as Connected or Not connected, with a link to get a free key.
- **Free models available.** The list is fetched live from each connected provider, so it is always current, and filtered to free text models. It has a search box, an icon per provider, the context size, and ★ **Best for review** / ★ **Best for writing** marks.
- **Best model suggestion.** The ranking is simple and explainable (`scoreModel` in `src/lib/ai.ts`). Large models known to follow instructions and quote exactly come first, and tiny models last. **Use best suggestions** applies it.
- **Modes:**
  - **Auto** (default) uses the best connected model and **switches to the next one** if a model is busy, over quota or fails, saying which model it switched from.
  - **Choose** picks a model per job: the second opinion on Review, and polishing on Ask. The automatic models still act as backups.
  - **Team** has up to 3 models review the same message **side by side**. Each answer is checked on its own, then the suggestions are combined. Each shows “2 of 3 models agree”, and by default only suggestions most of the team agrees on are shown. The suggested team takes the best model from each provider, because models from different providers make different mistakes.
- Settings are saved in this browser only (`localStorage`).

**What it does in the tool**
- **Where and why.** The AI second opinion is a small indigo panel in its own column to the right of the Review results on wide screens (below them on phones), so it is never mixed up with the rules:  a title, a “Personal info hidden” badge, one line (“Find what the rules missed.”) and one button. The result is a short list. **Found** rows are things the client did say that the rules missed (quote checked word for word); **Idea** rows are a suggested answer for an open item. Each row has one **Accept** (an Idea fills your brief as your own choice). The model and other details sit in a closed **Details**. More AI ideas appear as chips on the Brief fields, and on Ask each question gets AI answer options, **Offer these to the client** and **Use AI wording**. If the AI fails, the rules’ review stays and the button becomes **Try again**. The demo shows the card with a sign-up button and makes no AI call.
- **Used efficiently.** The AI runs only when you press the button. It is asked only about the decisions the rules left open (all of them only if the rules confirmed everything), so the prompt and the answer are short. An unchanged message is never sent twice: the answer is kept for the visit, keyed by a hash of the masked text, the decisions and the models, and two quick presses share one request. Failed answers are not kept, so Try again really asks again. Answer options and the client question for each open item come back in the same call, so they cost nothing extra. The limit stays at 30 checks per user per hour (`AI_RATE_LIMIT`).
- **Review → AI second opinion.** A suggestion is kept only if its quote appears **word for word** in the client's message, the same rule the engine follows. Dropped answers are counted. Nothing changes until you press **Accept**, and accepted items are marked “Accepted from AI”.
- **Check before sending.** Each AI button has a **See what’s sent** toggle beside it that shows exactly what the AI will get, with emails, links, phone numbers, amounts and ID numbers swapped for placeholders such as `[email 1]`. Nothing is sent until you press the AI button. See [Responsible design](#responsible-design) for details.
- **Ask → Polish with AI.** This writes a friendlier email or chat message as a separate draft you can edit, copy or discard, and names the model that wrote it. The prompt forbids adding prices, dates or promises.

**How keys are kept safe.** The browser calls `/api/ai` on our own site. On Vercel that is `api/ai.js`, on Netlify it is `netlify/functions/ai.mts`, and with `npm run dev` it is Vite middleware. Both use `netlify/lib/aiCore.ts` and read the keys on the server. The keys have no `VITE_` prefix, so they never reach the bundle, and status replies never include them. The server limits input size, accepts only free models from connected providers, never logs the text, and treats the client's message as data, not instructions.

**Setup.** Add any of the keys to `.env.local` (git-ignored) and restart `npm run dev`. On Vercel or Netlify, add them as environment variables, then redeploy (see [Deploy on Vercel](#deploy-on-vercel)). `GEMINI_MODEL` is optional and changes the model. With no keys, the AI panels say “AI assist is off on this site” and everything else works.

**How well does it work? (measured).** We ran the second opinion against hand-labelled messages and compared it with the rules: [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md) (current prompt) and [docs/AI_EVALUATION_run1.md](docs/AI_EVALUATION_run1.md) (first prompt). Run it yourself with `npm run eval:ai` (about one request per message, so it uses your key's quota). Summary of the current run, on the points a client actually stated:

| Messages | Rules right | AI alone right | Rules + AI right | AI fixes / breaks |
|---|---|---|---|---|
| 15 **new, messy** messages (words for numbers, Hinglish, voice-note style, negations, rambling emails) | 70% | 96% | **100%** | 14 / 1 |
| 34 clean messages the rules were tuned on | 100% | 92–93% | 99–100% | 0 / 9 |

What this means, plainly:
- **On messy messages the AI helps a lot**, because the rules are word patterns and miss unusual phrasing. It fixed 14 wrong rule results and broke 1.
- **On clean messages it can only hurt**, because the rules are already right there. It raised 9 false alarms (it claimed something was present that the client never mentioned). That is why it only *suggests*: each suggestion shows its quote and waits for **Accept**, and an accepted one can be undone.
- Every quote the AI gives must appear word for word in the message, or it is dropped (0 were dropped in these runs). The check does not yet verify that a quote really *supports* its label, which is where the false alarms come from.

Honest limits of this evidence: the messy set is small (15) and its labels were written by one author (the project's AI assistant), not an independent person. **The prompt was improved after the first run, using the same messages**, so the second run's numbers are optimistic. The first run, with a generic prompt, gave 74% → 95% on the messy set with 18 false alarms on the clean sets. The model fell back to the lighter Gemini Flash-Lite in these runs because the main model timed out, and 2 requests failed and were excluded. Answers vary from run to run. Groq and OpenRouter were not run live.

**Known limits.** The per-user limit (30 AI calls an hour by default, `AI_RATE_LIMIT`) is kept in each server instance's memory, so it is a soft cap, not an exact quota. Free tiers may let providers use what you send to improve their models, so check each provider's terms before using real client messages. The ranking is a heuristic, not a benchmark. Unit tests use faked provider replies (`src/lib/ai.test.ts`). The evaluation above, and a manual check of Gemini's model list, ran against the live Gemini API. Groq and OpenRouter have **not** been run live.

## Deploy on Vercel

The site is a static Vite app plus one small serverless function for the AI route, so it deploys on Vercel as it is.

1. Push the project to a GitHub repository (`.env.local` is git-ignored, so no keys are uploaded).
2. On [vercel.com](https://vercel.com), choose **Add New → Project**, import the repository, and keep the detected settings (Framework: Vite, Build command: `npm run build`, Output: `dist`).
3. Before deploying, open **Environment Variables** and add (for Production, Preview and Development):

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your Supabase Project URL |
   | `VITE_SUPABASE_ANON_KEY` | your Supabase publishable (anon) key |
   | `GEMINI_API_KEY` | your Google AI Studio key (optional; add `GROQ_API_KEY` or `OPENROUTER_API_KEY` for more models) |
   | `AI_RATE_LIMIT` | optional, AI calls per user per hour (default 30) |

   Before the first deploy, also do steps 1 to 3 of [Accounts → Setup](#setup) in Supabase (run the SQL), or sign-in will work but saving will fail.
4. Click **Deploy**. Changing an environment variable later needs a **Redeploy**, because the two `VITE_` values are baked in at build time.
5. In Supabase, open **Authentication → URL Configuration**. Set **Site URL** to your Vercel address (for example `https://briefready.vercel.app`) and add the same address, plus `http://localhost:5173`, under **Redirect URLs**.
6. Open the live site. Check that Sign up works, that the **demo login** on the Sign in page works, and that **Get AI second opinion** works while signed in.

How the AI route works on Vercel: `api/ai.js` is a bundled copy of `server/vercel.ts` and `netlify/lib/aiCore.ts`, committed to the repository so the deploy does not depend on build order. If you change `aiCore.ts` or `server/vercel.ts`, run `npm run build:api` and commit the new `api/ai.js`. `vercel.json` gives it up to 60 seconds, because free AI models can be slow. The Netlify version (`netlify/functions/ai.mts`, `netlify.toml`) still works if you prefer Netlify.

## Accounts (optional)

### Why sign-in looked broken

The sign-in code was complete, but no Supabase project was connected. Vite reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` **when it builds**. With no `.env.local` (locally) and no Netlify environment variables (online), both were empty. The app then treated accounts as switched off, and every sign-in screen said “Accounts are not set up yet”. Three smaller bugs are also fixed:

- **An expired or reused email link** came back as `#error=…`. The hash router read that as an unknown page, so no message appeared. It now opens Sign in and explains what happened.
- **An email link opened in another browser** has a sign-in code that only works in the browser that asked for it. It used to fail silently. It now says to open the link in the same browser, or to sign in with a password.
- **Signing up with an email that already has an account** showed “Check your email”. It now says to sign in instead.

Netlify now also sends direct paths such as `/login` to the app instead of a 404.

### Setup

**Sign-in is required to use the tools when accounts are set up, except for a built-in demo.** The Sign in page shows a public demo login (`demo@briefready.app` / `BriefReady-Demo-2026`, with a **Use demo login** button) for a seeded account with a sample client and two briefs; the database refuses to delete it and the app hides its delete button. A guest demo route (`#/demo`) still exists but is no longer linked; it opens a fixed sample message so a visitor, or a judge, can click through Review, Brief, Ask and Update in seconds without an account. The demo skips AI and saving, and offers sign-up throughout. Visitors who are not signed in see the welcome page and the Sign in and Create account screens. Every tool page (the workspace, AI settings, My briefs) sends them to Sign in, and the workspace does not even load. The AI route (`/api/ai`) also refuses a call that has no valid Supabase sign-in, so the check cannot be bypassed from the browser's address bar. **If the two Supabase variables are not set, accounts are off and the whole app stays open as a guest tool**, which is how it behaves in a fresh checkout. Sign-in uses [Supabase Auth](https://supabase.com/docs/guides/auth) with PKCE: email and password, Google, or an emailed magic link.

1. Create a Supabase project.
2. In **SQL Editor**, run [`docs/supabase.sql`](docs/supabase.sql). It creates the `briefs` and `clients` tables, turns on Row Level Security so each user can only read and change their own rows, links each brief to at most one of the same user's clients, and adds `delete_my_account()`. The file is safe to run again on a database that already has `briefs`. Until the Clients part has been run, the app works as before and the Clients screen says a database update is needed. Until the Brief status part has been run, the Draft / Sent / Approved buttons stay hidden.
3. In **Authentication → URL Configuration**, set the Site URL to your deployed address and add `http://localhost:5173` to the redirect URLs.
4. Optional, for **Continue with Google** (free): see [Google sign-in](#google-sign-in-optional) below. The button appears by itself once Google is switched on in Supabase, and stays hidden until then.
5. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, which come from **Project Settings → API**. Use the **anon** key only; never put the `service_role` key in this app. On Vercel or Netlify, set the same two variables in the project's environment variables and redeploy.
6. Restart `npm run dev`.

**Netlify:**
1. Go to **Site configuration → Environment variables → Add a variable**. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as above, for all deploy contexts.
2. Go to **Deploys → Trigger deploy → Clear cache and deploy site**. The variables only take effect in a new build.
3. In Supabase, go to **Authentication → URL Configuration**. Set **Site URL** to your Netlify address, for example `https://your-site.netlify.app`, and add the same address plus `http://localhost:5173` under **Redirect URLs**.
4. Sign-in emails such as confirm, magic link and reset use Supabase's built-in mail service, which is rate-limited. For a demo, either confirm test users yourself in **Authentication → Users**, or turn off **Confirm email** under **Authentication → Providers → Email**.

#### Google sign-in (optional)

Free on both sides. Supabase Auth includes Google at no cost, and a Google Cloud OAuth client is free.
1. In [Google Cloud Console](https://console.cloud.google.com/), open **APIs & Services → OAuth consent screen**, choose **External**, and fill in the app name and your email. Add `<project-ref>.supabase.co` under authorised domains.
2. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**. Under **Authorised redirect URIs** add `https://<project-ref>.supabase.co/auth/v1/callback` (Supabase shows this exact URL on its Google provider page).
3. In Supabase, open **Authentication → Providers (Sign In / Providers) → Google**, switch it on, and paste the client ID and client secret. Keep the secret there only; it never goes in this app or its `.env`.
4. In **Authentication → URL Configuration**, keep the Site URL as your deployed address and make sure `http://localhost:5173` and your deployed address are under **Redirect URLs**.
**On the live site** Google is switched on. Its Google consent screen is still in **Testing** mode, so only Google accounts added as test users in Google Cloud can use it; everyone else should use email and password until the consent screen is published (that needs a home page and privacy policy link on its Branding page).

The app asks Supabase's public settings whether Google is on, and only then shows the button. Google brings the user back to the site's root with `?code=`; the hash route they came from is remembered for the tab.

**What is sent where:** the auth service only ever receives an email address and password, or a Google sign-in. Pasted client text is never sent to it. A brief goes to the `briefs` table only when a signed-in user presses **Save**, and the original message goes too only if they tick that box.

**Routes** (hash-based): `#/` the tool, `#/about` how it works, `#/settings` AI models, `#/login`, `#/signup`, `#/forgot-password`, `#/reset-password`, `#/check-email`, `#/account`. `#/app` still works and opens the tool.

**Without the two variables**, the Supabase library is not even included in the build. The app makes no account calls, and the sign-in screens say “Accounts are not set up yet”.

**Signed-in users can:** save a brief from the Brief screen, list, open, rename and delete their briefs under **My briefs**, group briefs by client under **Clients** (name, plus optional email, phone, company and notes; pick a client when saving or move a brief later), mark each brief Draft, Sent or Approved in one click, sign out, and delete their account with all its data. Client details stay in Supabase and are never sent to the AI route.

**Verification status:** we tested locally: the sign-in screens, validation, server-unreachable errors, the expired-link and other-browser messages, and guest mode with no keys. We have **not yet** tested sign-up, Google, magic link, password reset, saving, or Row Level Security with two accounts against a real Supabase project. That needs a project the team owns; the SQL file ends with a two-account RLS check. **[Team to fill in: which of these have since been tried on the live site (for example sign-up, Continue with Google, saving a brief), and on what date. Delete this note when done.]**

## Tests

`npm test` runs **239 Vitest tests in 18 files**, and `npm run e2e` runs **17 Playwright browser tests** (both checked on a fresh clone on 17 December 2026). They include:

- accuracy thresholds on the English and Hindi/Hinglish answer keys (0 invented quotes, ≥ 80% gaps caught, ≥ 90% exact labels, 0 gaps called Confirmed on the English sets);
- regression tests for each rule bug we found ("Maybe 2" read as a date, "complete" read as a definition of done, a "mobile app" read as mobile-friendly, and others);
- whole-conversation splitting, merging and contradictions on 11 labelled threads (78 tests);
- privacy masking and the per-user AI rate limit; the AI route with faked provider replies;
- reply loop, question ranking, channel formats, Markdown export, checklist merging, "Added by you" labelling;
- sign-in form checks, client form checks, brief status and legal pages;
- reliability (`src/lib/reliability.test.ts`): wordless or binary input, work kept across a refresh, database and AI requests that never answer, AI error pages, the 12,000-character AI limit, an empty `AI_RATE_LIMIT`;
- `server/bundle.test.ts`: fails if the committed `api/ai.js` (what Vercel runs) is older than its TypeScript source.

`npm run e2e` runs Playwright browser tests (`e2e/`) for the main journey and the cases a reviewer will try: empty and wordless input, Devanagari text, refresh mid-journey, double clicks on Next, Back, Update and Send to AI, a PNG or empty file uploaded as a chat, an over-long chat, AI rate limit, timeout and offline errors, saving twice, saving a long conversation with its original text, and My briefs or Clients when the database fails or never answers. The signed-in tests answer a fake Supabase address themselves, so they never touch a real database.

No test calls Supabase or an AI provider. What is tested, the current accuracy numbers, the manual checks and the user-test status are in [docs/TESTING.md](docs/TESTING.md).

## Accessibility

Target WCAG 2.2 AA. **Lighthouse (Chrome 159, local site) scored Accessibility 100 and Best Practices 100** on the welcome page, the demo and the sign-up page. axe-core found no violations on the welcome page, the demo, all five steps, Settings, How it works, Sign in, Sign up, Forgot password, Check email and Account, in light and dark mode. Status is always colour plus icon plus word, all arrows are decorative (`aria-hidden`), reduced motion turns off every animation (arrows, drifting bubbles, confetti), and layouts were checked at 375px and desktop widths. Text over the translucent glass on the sign-in panel could not be measured by the tools, so its worst case was checked by hand. See [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for what was checked, how to repeat it and what was **not** tested (no real screen-reader or assistive-technology user testing yet).

## Responsible design

- **Privacy: AI is opt-in.** The rules run in the browser. Text goes to an AI provider only when the user presses **Get AI second opinion** or **Polish with AI**, and each button says so. Our server passes it through without storing or logging it.
- **Privacy: personal details are masked before AI, and shown first.** Email addresses, links, phone numbers, exact amounts of money, card numbers, Aadhaar-style ID numbers and PAN numbers are swapped for placeholders such as `[email 1]` or `[amount 1]` in the browser. A **See what’s sent** toggle beside each AI button shows exactly what the AI will get, with the placeholders highlighted; nothing is sent until the user presses the AI button. The server masks again in case another client calls `/api/ai`, and the prompt tells the model that `[amount N]` is a specific sum and `[link N]` a specific web address, so budget and reference-site judgements still work (hedges like "around" stay visible). The real details are put back in the answer on the user's screen, so quotes still match the message. Dates are kept. Names and street addresses are not detected (code: `src/lib/pii.ts`). Saved client details are never part of an AI request.
- **Fair use: a per-user AI limit.** Each signed-in user may make 30 AI calls an hour (set `AI_RATE_LIMIT` on the server to change it, or `0` to switch it off). Over the limit, the route answers 429 with how long to wait. The count is kept in the server's memory, so no database is needed; on serverless hosts each warm instance counts on its own, so it is a soft cap against runaway use rather than an exact quota.
- **Privacy: the tool stores nothing by itself.** The pasted text is processed in the browser and kept only in memory. It is not stored, logged or sent anywhere. Fonts are bundled, and there is no analytics or tracker, so a guest's page contacts no third party. The browser keeps only small settings: the light/dark choice (after the user changes it) and a flag that the first-visit guide was shown. One exception: right before **Continue with Google** leaves the page, the current brief is held in this tab's `sessionStorage`, so it is still there on return. It is deleted as soon as it is read back.
- **Privacy: saving is opt-in.** Nothing goes to the server until a signed-in user presses **Save**. The save panel says what will be stored. The original request text is saved with the brief so reopening it shows the Original message card. Users can delete any brief, or their whole account and all its data, from **My briefs**.
- **Security.** Supabase handles passwords and sessions, using PKCE; this app never stores passwords or tokens itself. Row Level Security limits every query to the user's own rows. The client holds only the public anon key; `.env` files are git-ignored and `.env.example` has no values. Input is limited to 3,000 characters for one message and 12,000 for a conversation (the AI route accepts up to 12,500 to allow for masking placeholders), and all text is rendered by React's escaping (no `dangerouslySetInnerHTML`).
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
| Inter and Outfit (via @fontsource, bundled) | Typefaces (body, headings) | SIL OFL |
| @supabase/supabase-js 2 | Optional accounts and saved briefs (loaded only when configured) | MIT |

**AI used by the product:** optional free models from Google Gemini, Groq and OpenRouter, server-side, and run only when the user presses an AI button; see [AI assist](#ai-assist-optional-free-models). The other external service is Supabase, for users who choose to sign in. All analysis is rule-based code in `src/engine` and `src/data`.

**AI-assisted development.** AI tools were used to build this project:

- The first version of the app (the UI skeleton, the rule engine core and the sample rules) was generated by Claude (Anthropic) on 10 December 2026, the afternoon the build started.
- Later work was done with Claude Code (Anthropic) during Round 2: fixes to the rules, the answer keys, tests, question ranking, Markdown export, the checklist, the accessibility pass, the accuracy panel, two full visual redesigns, the Supabase sign-in and saved briefs, the optional AI second opinion and message polish with its evaluation, the Vercel and Netlify routes, the demo mode, and this README. The team reviewed and tested the results. The Dribbble inspirations are credited in [Design](#design).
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
| Two panes: request beside the review | Done in a different layout: the original message sits in a card directly above the findings (not side by side), with its cited phrases underlined and numbered. |
| Accessibility: text and icons as well as colour, keyboard, contrast | Done and audited with axe. No screen-reader test yet. |
| Optional opt-in AI layer, masking of emails, phones, links and amounts | AI layer **built** (optional, server-side, opt-in; see [AI assist](#ai-assist-optional-free-models) and [its evaluation](docs/AI_EVALUATION.md)). **Masking built**: emails, links, phone numbers, amounts and ID numbers are replaced with placeholders in the browser and again on the server, and the user sees what the AI will receive before anything is sent. |
| Rate limiting, server-side key | Server-side key **done** (keys never reach the browser, and AI calls need a sign-in). **Per-user rate limit built** (30 AI calls an hour by default; a soft, in-memory cap). |
| "A finding that fails the existence check is discarded and never shown as Missing" | Differs: such a finding is shown as Missing, so every decision keeps a row. It is never shown as Confirmed. |
| Test with 5+ users; chatbot comparison | Chatbot comparison **done** (single rater, 3 requests, 2 models; see [results](docs/testing/CHATBOT_RESULTS.md)). **User tests not done yet.** See below. |
| Deployed link and public repository | Done: [live demo](https://brief-ready-livid-iota.vercel.app) and [repository](https://github.com/Siddu3457/BriefReady) |

## Evidence still to add

Materials are ready in [docs/testing](docs/testing): the [user test kit](docs/testing/USER_TEST_KIT.md) for running sessions (facilitator script, [tester tasks](docs/testing/TESTER_TASKS.md), [observer sheet](docs/testing/OBSERVER_SHEET.md) and a one-page [summary template](docs/testing/USER_TEST_SUMMARY_TEMPLATE.md)), the [user test plan](docs/testing/USER_TEST_PLAN.md) with the questions to ask, the [chatbot comparison protocol](docs/testing/CHATBOT_COMPARISON.md), and blank result sheets. After filling the sheets, `npm run summarise` prints the counts.

These need real people and cannot be generated:

- [ ] **User testing.** 5 or more users try the tool on a real or realistic request. Record who (role), the task, what went wrong, and answers to: "Would you send these questions with minor edits?" (target 4 of 5).
- [x] **Chatbot comparison.** Done: see [docs/testing/CHATBOT_RESULTS.md](docs/testing/CHATBOT_RESULTS.md). With a plain prompt, two Gemini models invented 20–21 details across the three sample requests; told not to guess, the same model invented none. BriefReady cites only phrases that are in the request (0 invented quotes). One rater and few requests: a teammate should recount from the transcripts.
- [ ] **Larger held-out set.** Add 10 or more requests (for example from your audit sources) to `src/data/holdoutKey.ts`, label them before running, and do not tune the rules afterwards.

## Known limitations

- English, Hindi and Hinglish only. Rules match words and patterns, so unusual phrasing, slang, typos and other languages can be missed or misread (for example "Let us catch up soon." is read as a vague deadline).
- It does not understand the whole request. It checks 13 standard decisions plus deliverable and style, In a conversation it flags contradictions only for budget, deadline, pages and revisions (see [docs/CONVERSATIONS.md](docs/CONVERSATIONS.md)); within a single message it does not catch contradictions between sentences.
- Highlights are by exact phrase. A phrase repeated in the request is highlighted everywhere.
- Accuracy numbers come from small, team-written sets.
- The AI second opinion can raise false alarms on clean messages and is slower than the rules (see [its evaluation](docs/AI_EVALUATION.md)). It only suggests; you accept or dismiss each item.

## Roadmap

The full product roadmap and future development plan is in [docs/ROADMAP.md](docs/ROADMAP.md). In short:

1. Larger and independently written answer keys; report accuracy per decision.
2. Screen-reader and assistive-technology user testing.
3. A stricter AI check that also verifies a quote actually supports its label, and an exact (database-backed) AI rate limit.
4. More languages beyond Hindi and Hinglish, and contradiction checks for more decisions in conversations.
5. Save and compare briefs across versions of a request.

## Team and contributions

| Member | Role in the plan | What they actually did |
|---|---|---|
| Dinakaran S | Research and front end (as planned in Round 1) | Helped throughout: made some edits to the work and suggested adding the optional AI second opinion, which became the AI feature described in section 5. |
| Siddhartha | Analysis engine and back end (as planned in Round 1) | Directed and carried out the whole Round 2 build with Claude Code: product decisions, design choices, testing in the browser, the Supabase, Gemini and Vercel set-up, the GitHub repository and this submission. Claude Code wrote most of the implementation code at his direction. |

Judges may ask any team member to explain any part of the code. Both members should be able to walk through `ruleEngine.ts`, `replyLoop.ts` and `questions.ts`.
