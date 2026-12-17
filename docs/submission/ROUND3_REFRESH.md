# Round 3 PDF: what to refresh before submitting

The PDF `NoGuessWork_BriefReady_Round3.pdf` is built from `report-round3.html` (screenshots in `round3/`).
Every number in it came from runs on 17 December 2026 at commit 6da873e (239 unit tests, 17 browser tests). Yellow `[ ... ]` marks in the PDF are
spots the team must fill in or refresh. Remove each mark once it is done.

## Refresh at the end (after the last pull request merges)

1. Test count: `npm test`. Update 217 / 16 files on the cover and in section 7 (per-file table:
   `npx vitest run --reporter=verbose | grep -E "^ +[✓×]" | awk '{print $2}' | sort | uniq -c`).
2. Accuracy: `npm run accuracy`, `npm run accuracy:holdout`, `npm run accuracy:hindi`. Update the cover stats and the
   section 7 table (and section 2 ② if the Hindi held-out score changed).
3. Browser tests: `npm run e2e` (Playwright); update 17 in sections 1, 6 and 7.
4. Reliability table (section 6): re-check each row on the live site.
5. User tests: fill in only if sessions were really run (`npm run summarise`); otherwise delete the yellow mark and keep the
   "not run" sentence.
6. Brief status (section 4): confirm the `status` column from `docs/supabase.sql` is applied live, or say the feature is
   built but switched off.
7. Team table (section 9): Dinakaran's Round 3 contribution and a check of Siddhartha's line.
8. Build window (section 9): final commit count and date (`git rev-list --count HEAD`, `git log -1 --format=%ad`).
9. Screenshots: re-take if the screens changed (below).

## Regenerate

```bash
npm install
npm run build && npx vite preview --port 4173 &   # local build WITHOUT Supabase env vars, so the tools open without sign-in
node docs/submission/build-round3.cjs             # writes docs/submission/NoGuessWork_BriefReady_Round3.pdf
```

Screenshots: `01` and `13` are from the live site; `02` to `12` from the local preview build (the AI status request was
answered with the live site's status so the "what the AI will see" preview shows; nothing was sent to an AI);
`14-client-page.jpg` is a crop of an earlier development screenshot with sample data (signed in), since Clients needs a
Supabase account. Save new images as JPEG in `docs/submission/round3/` under the same names and rebuild.
