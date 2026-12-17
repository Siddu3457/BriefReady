# User test plan

Ready-to-use materials for the day (facilitator script, tester handout, observer sheet, summary template) are in [USER_TEST_KIT.md](USER_TEST_KIT.md).

Goal: find out whether real freelancers and small-team members can use BriefReady, whether they trust what it labels, and whether they would actually send the questions it writes.

Round 1 targets this test must answer:

| Target from our plan | How it is measured here |
|---|---|
| At least 4 of 5 testers would send the questions with minor edits | Question Q3 below |
| A first review in under a minute | Observer stopwatch, Task A |
| Nothing shown as Confirmed that the client did not say | Question Q2 and the observer's own check |

## Who to test

- **At least 5 people**, more is better. Aim for people who have received a client request (freelancers, students doing paid work, small-agency staff). People from the Round 1 survey who said they have done client work are the best match.
- Do not test with your own team members.
- Record **role and experience only**. No names, no contact details.

## Before each session (2 minutes)

Say this to the tester:

> This tool is being tested, not you. There are no wrong answers. You can stop at any time. We will write down what you do and say, but not your name. If you use your own client request, remove names, prices and anything confidential first. The text you paste stays in your browser and is not sent anywhere.

**Signing in.** The tools now need a sign-in. Before each session, sign in yourself on the laptop the tester will use (any test account), so the tester starts straight on the Paste screen. Or let the tester create their own account (about 30 seconds, no email confirmation needed). Use email and password: **Continue with Google** only works for Google accounts listed as test users while the Google consent screen is in Testing mode. A tester who does not want an account can still do Task A with the built-in **Try the demo** on the welcome page, but not Task B (their own request).

Ask for a clear yes before starting. Do not coach during the tasks. If they are stuck for more than 60 seconds, note it as a problem, then give a hint.

## Tasks (about 10 minutes)

Give each tester the app open on the first step. Start a stopwatch for Task A.

**Task A: first review.** "Here is a message from a client. Use the tool to find out what is still unclear." Give them this request:

> We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000.

(Or let them press the Salon website example.) Stop the watch when the Review screen (step 2) is on screen. Note the time.

**Task B: your own request.** "Think of a real client request you received, or make one up that sounds real. Paste it in." Let them type or paste. Note whether any result surprised them.

**Task C: send the questions.** "Imagine you will reply to this client. Edit the questions however you like, then copy the message." Note how many words they changed and whether they unticked or reworded questions.

**Task D (optional): the reply.** "The client answers: *We need 5 pages: Home, About, Services, Gallery, Contact. Launch by 15 January. Budget is ₹25,000. We will provide the text and photos.* Paste it and see what changes." Note whether they understood the change list.

## Observer sheet (fill in while watching)

Write one row per tester in `user-test-results.csv`. Columns you fill during the session:

- `task_a_time_to_first_review_sec`, `task_b_own_request_used`, `wrongly_confirmed_count`
- `questions_edit_notes`: what they changed in Task C
- `used_keyboard_only`: `y` if they used only the keyboard, `n` otherwise, `na` if not offered
- `observer_notes`: anything confusing, errors, or things they said aloud

Allowed values: `would_send_questions` = `yes_small`, `yes_big` or `no`; `would_use_before_quoting` = `yes`, `maybe` or `no`; `task_b_own_request_used` = `y` or `n`. Put any text that contains a comma in double quotes.

**Wrongly confirmed:** after Task B, read every item marked Confirmed against the original text. Count every item marked Confirmed that the client did not clearly state (or that the tester disagrees with). This is the most important number in the test.

## Questions for the tester (paste into a form, or read aloud)

Use the same wording for everyone.

1. **Did the labels (Confirmed, Unclear, Missing) match how you read the client's message?**
   1 = not at all · 2 · 3 · 4 · 5 = completely
2. **Was anything marked Confirmed that the client did not really say?**
   No / Yes → which one?
3. **Would you send the questions this tool wrote to a client?**
   - Yes, with small edits (a few words)
   - Yes, but only after big changes
   - No
4. **How useful was this tool for understanding the request?**
   1 = not useful · 5 = very useful
5. **How easy was it to use?**
   1 = very hard · 5 = very easy
6. **Would you use it before quoting a real client?**
   Yes / Maybe / No
7. **What was the most confusing part?** (free text)
8. **What is missing that you expected?** (free text)
9. **Which are you?** Solo freelancer / small agency or studio / student or early career / other. How many client projects have you done? 0 / 1–3 / 4–10 / more than 10.

**Definition of "small edits" for question 3:** the tester sent the questions after changing roughly a quarter of the text or less. Decide this from your notes, not only from the tester's answer, and note any difference.

## After the sessions

Run:

```bash
npm run summarise
```

It reads `docs/testing/user-test-results.csv` and `docs/testing/chatbot-comparison.csv` and prints the counts. Report the numbers as they are, including bad ones. A test that found three problems and fixed them is worth more to the judges than a test that found none.

## What to write up (README and Round 3 report)

- How many testers, who they were (roles and experience), how they were found.
- The result for each target in the table at the top, as counts ("3 of 5"), not only percentages.
- The three biggest problems they hit and what you changed because of them, with the commit.
- What you could not test, such as screen-reader users and non-English requests.

## Ethics and honesty

- Participation is voluntary and anonymous. Delete any confidential text a tester pasted.
- Do not pick or drop testers based on how positive they were.
- Do not rewrite results afterwards. Fix the product, then test again, and report both rounds.
- Small samples show problems, not statistics. Say so.
