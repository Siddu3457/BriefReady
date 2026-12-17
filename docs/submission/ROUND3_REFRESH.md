# Round 3 PDF: what to refresh before submitting

The PDF `NoGuessWork_BriefReady_Round3.pdf` is built from `report-round3.html` (screenshots in `round3/`).
Every number in it came from runs on 17 and 18 December 2026 (IST) at commit f410495 (258 unit tests in 20 files, 28 browser tests, accuracy unchanged). Yellow `[ ... ]` marks in the PDF are
spots the team must fill in or refresh. Remove each mark once it is done.

## Refresh at the end (after the last pull request merges)

1. Test count: `npm test`. Update 258 / 20 files on the cover and in section 9 (per-file table:
   `npx vitest run --reporter=verbose | grep -E "^ +[✓×]" | awk '{print $2}' | sort | uniq -c`).
2. Accuracy: `npm run accuracy`, `npm run accuracy:holdout`, `npm run accuracy:hindi`. Update the cover stats and the
   section 9 table (and section 2 ② if the Hindi held-out score changed).
3. Browser tests: `npm run e2e` (Playwright); update 28 in sections 1, 7 and 9.
4. Reliability table (section 7; source docs/testing/RELIABILITY.md): re-check each row on the live site.
5. User tests: fill in only if sessions were really run (`npm run summarise`); otherwise delete the yellow mark and keep the
   "not run" sentence.
6. Brief status (section 5): confirm the `status` column from `docs/supabase.sql` is applied live, or say the feature is
   built but switched off.
7. Team table (section 11): Dinakaran's Round 3 contribution and a check of Siddhartha's line.
8. Build window (section 11): final commit count and date (`git rev-list --count HEAD`, `git log -1 --format=%ad`).
9. Security open items (section 8): leaked-password protection, the 200 KB brief cap SQL, the AI key rotation.
10. Screenshots: re-take if the screens changed (below).

## Regenerate

```bash
npm install
npm run build && npx vite preview --port 4173 &   # local build WITHOUT Supabase env vars, so the tools open without sign-in
node docs/submission/build-round3.cjs             # writes docs/submission/NoGuessWork_BriefReady_Round3.pdf
```

Screenshots (all re-taken on 18 December IST in the brutalist look): `01` and `13` are from the live site; `05`, `06`, `10`, `11`,
`12`, `15` and `20` to `25` are from a local preview build of main at f410495 with no Supabase env vars (the AI status request
was answered with the live site's status so the AI card shows; nothing was sent to an AI). `20` to `25` are the section 3
before/after run on `round3/ba-thread.txt`, a Hinglish WhatsApp thread written by the team. `14-client-page.jpg` is still a crop of an
earlier development screenshot (old look, signed in), since Clients needs a Supabase account. Save new images as JPEG in
`docs/submission/round3/` under the same names and rebuild.
