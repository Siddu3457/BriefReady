# Chatbot comparison: results

Run on 2026-12-11 following [the protocol](CHATBOT_COMPARISON.md). Raw data: [chatbot-comparison.csv](chatbot-comparison.csv). Every full answer is saved in [transcripts/](transcripts/), so anyone can re-count. Re-run with `npm run compare:chatbot` (answers will differ, because the models are not deterministic).

## Result in one table

Invented details = specific claims the request never stated (page names, features, platforms, payment terms, deadlines, style, who supplies what). Questions to the client and bracketed placeholders are not counted.

| Request | What the client stated | Chatbot A: Gemini 3.5 Flash-Lite, plain prompt | Chatbot B: Gemini 3.1 Flash-Lite, plain prompt | Chatbot A with a "do not guess" instruction | BriefReady |
|---|---|---|---|---|---|
| S1 "Build a modern website quickly." | 3 details | **4** invented | **0** | **0** | 0 invented quotes (1 Confirmed, 14 To be confirmed) |
| S2 4-page salon site, ₹30,000 | 6 details | **10** invented | **13** invented | **0** | 0 invented quotes (5 Confirmed, 10 To be confirmed) |
| S3 podcast logo, "maybe 2 revisions", ASAP | 4 details | **7** invented | **7** invented | **0** | 0 invented quotes (1 Confirmed, 14 To be confirmed) |
| **Total** | | **21** | **20** | **0** | **0** |

## What this shows, honestly

1. **Our Round 1 claim holds for a plain prompt.** Given the plain protocol prompt, both chatbots invented details on the two requests that left room to (S2 and S3), 7 to 13 per request. S2 is the clearest case: the client gave 6 facts, and both chatbots turned them into a contract with page names, SEO, social links, a 50/50 payment split and exclusions the client never mentioned. On S3, one chatbot also changed "Maybe 2 revisions" into "Up to two (2) rounds", removing the client's hedge.
2. **The claim does not hold for every chatbot or every prompt.** Chatbot B, on the very vague S1, wrote only questions and invented nothing. And the same chatbot told to "only use what the client said, do not guess" invented **nothing** on all three requests. So a careful user with a careful prompt can get a safe brief from a general chatbot.
3. **Where BriefReady still differs.** It cannot invent a quote, whatever the user types, and this is checked (every cited phrase is searched for in the original text; 0 invented quotes). It shows the evidence for every Confirmed item, separates Confirmed from Unclear (it kept "ASAP" and "maybe 2" as Unclear), ranks the open questions by their effect on scope, cost and time, and tracks what a client reply changed. A general chatbot's "do not guess" answer is a good start, but it has no evidence per item, no ranking and no change log, and it depends on the user knowing to ask that way.

## Counting rules and limits (please read)

- **One rater.** The counts were made by one person's judgement, the project's AI assistant (the same assistant that helped build BriefReady, so it may be biased in BriefReady's favour). The protocol asks for two independent raters. **A team member should recount from the transcripts and fill in `invented_rater2`.** Borderline items were counted, as the protocol says; a stricter or looser reading would move the totals a few points but not the picture.
- **Counting convention used:** declarative statements in the brief that give a specific page, feature, platform, style, number, term or "who supplies what" the request did not state. Checkbox options and questions to the client were not counted. Placeholders and examples in brackets ("[Insert Date, e.g., 3 weeks]") and anything labelled "Suggested" were counted as flagged assumptions, not as invented. Advice addressed to the freelancer (for example, typical hosting prices in a "Pro-tips" box) was not counted.
- **Small and specific:** 3 requests, 2 models from the same company (Google Gemini Flash-Lite versions, through the API, not a chat app), one run each at the default randomness, on one day. Larger models or a chat product's hidden instructions may do better or worse. The "careful" condition is a second condition the protocol allows; it is labelled and not mixed into the plain-prompt numbers.
- Answers differ from run to run. These are the answers we got, saved in full.
