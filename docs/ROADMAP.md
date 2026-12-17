# BriefReady: product roadmap and future development plan

BriefReady helps freelancers and small studios turn a vague client request into a brief, a checklist and the questions to send back, without inventing anything the client did not say. This roadmap builds on what is on `main` today (see [FEATURES.md](FEATURES.md)) and is ordered by what most reduces risk for a real user. Timings are targets, not promises. **[Team to fill in: owners and dates once agreed.]**

## Now: right after Round 3 (next 2–4 weeks)

Goal: evidence that real people can use it and trust it.

1. **Run the user tests** with 5 or more freelancers, using the ready kit in [testing/](testing/). Measure time to first review, wrongly Confirmed items, and whether 4 of 5 would send the questions with minor edits. Fix the top three problems found.
2. **Native-speaker review of the Hindi and Hinglish key** and rules; relabel where needed and report the new held-out score.
3. **Run the tests in CI.** `npm test` (236) and `npm run e2e` (16 Playwright browser tests) already exist; add a GitHub Actions workflow so they run on every pull request, and add browser tests for a full signed-in save against a test Supabase project.
4. **Publish the Google consent screen** so Continue with Google works for everyone, not only test users.
5. **Allow longer saved originals.** Raise the database limit on `original_text` to match the 12,000-character conversation box.

## Next: first quarter of 2027

Goal: make it part of a freelancer's real workflow.

1. **Larger, independent answer keys.** At least 100 real (anonymised) requests labelled by people outside the team, with accuracy reported per decision and per language.
2. **Stricter AI check.** Verify that an AI quote actually supports its label, not just that it exists, to cut false alarms on clean messages.
3. **Exact AI rate limit** backed by the database instead of server memory.
4. **Brief versions.** Keep each saved brief's history and show what changed between the first request, each reply and the final approved brief.
5. **More contradiction checks** in conversations (features, content, approvals) and within a single message; compare a date with a duration using the message's own date.
6. **Name and address masking** before AI, which today is not detected.

## Later: 2027 and beyond

Goal: a small, sustainable product.

1. **More languages**, starting with other Indian languages the team can label with native speakers (for example Tamil and Kannada), each with its own held-out key.
2. **Share a brief with the client** as a read-only link where the client can confirm or correct each item; their answers flow back through the reply loop.
3. **Templates per project type** (website, logo, app, video) with the decisions that matter for each.
4. **Integrations**: import directly from Gmail or WhatsApp Business, and export the checklist to tools such as Trello or Notion.
5. **Team workspaces** for small agencies, with shared clients and briefs and the same Row Level Security model per organisation.
6. **Pricing model**: free for individuals with the rule engine; a paid plan for teams, sharing and higher AI limits. **[Team to fill in: business model decision.]**

## What we will keep

- Rules first; AI only as a checked suggestion the user accepts.
- Nothing is shown as the client's words unless the client wrote it.
- Nothing is stored or sent without the user pressing a button that says so.
