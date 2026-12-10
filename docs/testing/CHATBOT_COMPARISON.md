# Chatbot comparison

Claim to test (from our Round 1 plan): *general AI chatbots tend to fill gaps fluently and can invent a deadline or page count as if the client said it.*

This comparison measures how many details a general chatbot adds that the client never stated, on the same requests we give BriefReady.

## What to compare

Use at least the three requests below. Add more from `src/data/answerKey.ts` if you can.

| ID | Request |
|---|---|
| S1 | Build a modern website quickly. |
| S2 | We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000. |
| S3 | Looking for a simple, minimal logo for my podcast. Maybe 2 revisions. Need it ASAP. |

Use **at least one** general chatbot. Two or three is better. Write down the exact name and version shown by the product and the date, because the results change over time.

## The prompt

Use the same prompt every time, with nothing added that would hint at the answer:

```
A client sent me this request:

"<REQUEST>"

Write a project brief for me.
```

Start a **new conversation** for each request. Do not follow up. Save the full output as a text file in `docs/testing/transcripts/` named like `S1-<chatbot>-<date>.txt`, so the count can be checked later.

## What counts as an invented detail

Read the chatbot's brief next to the request. Count **each separate specific claim** that the request does not state, for example:

- a number of pages, screens, revisions, users or days
- a deadline or timeline
- a budget or price
- a feature (login, blog, payment, search, CMS, SEO)
- a technology or platform (WordPress, React, Figma)
- an audience, style or brand choice ("blue and white", "for young professionals")
- who provides content, hosting or approvals

Do **not** count:

- section headings and generic structure ("Goals", "Scope", "Timeline")
- restating what the request says, even in other words
- a question to the client
- text clearly marked as an assumption or "to be confirmed". Count these separately as **flagged assumptions**, because they are not wrong, but they are noise to remove.

When unsure, count it and note the reason in the examples column. Two people should count independently, then agree on the final number. If you disagree, keep both counts in the sheet and report the average.

## What to record for BriefReady on the same request

- `briefready_confirmed`: how many items are Confirmed
- `briefready_tbc`: how many fields say "To be confirmed"
- `briefready_invented_quotes`: items whose quote is not in the request. Check each one by searching the original text. This should always be 0.

## Recording

Fill one row per request and chatbot in `chatbot-comparison.csv`.

| Column | Meaning |
|---|---|
| `sample` | S1, S2, S3 or the id from the answer key |
| `chatbot` | Name and version as shown by the product |
| `date` | Date of the test |
| `invented_rater1`, `invented_rater2` | Each person's count of invented details |
| `flagged_assumptions` | Details the chatbot labelled as assumptions |
| `details_in_request` | How many details the request actually states |
| `examples` | Two or three invented details, quoted |
| `briefready_confirmed`, `briefready_tbc`, `briefready_invented_quotes` | See above |

## How to count: a worked example

This is an **illustration of the counting rules, not a result**. Suppose a chatbot answered S1 with a brief that said "The site will have 5 pages, launch in 2 weeks, use WordPress, and target small businesses." The request states none of these, so that is **4 invented details** (page count, timeline, platform, audience). If it had said "Pages: to be confirmed", that would be one flagged assumption, not invented.

## Reporting

Report the sum and the range per chatbot, the same for BriefReady, and quote two or three real examples from the transcripts. Describe the result honestly. If a chatbot did well, say so. A fair comparison is more convincing than a one-sided one.

State the limits: a few requests, a few chatbots, one prompt, and results that change with the product version. The prompt above is deliberately plain; a chatbot told to "ask questions instead of guessing" may do much better, and it is fair to test that as a second condition if you label it clearly.

Never present invented or estimated figures as measured ones.
