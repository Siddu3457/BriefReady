# User test kit

Everything needed to run the user tests described in [USER_TEST_PLAN.md](USER_TEST_PLAN.md) with 5 or more people. The plan says *what* to measure and why. This kit is the part you print or open on the day.

| File | Who uses it | When |
|---|---|---|
| This page: checklist and facilitator script | Facilitator | Before and during each session |
| [TESTER_TASKS.md](TESTER_TASKS.md) | Tester | Handed over (or shown) at the start of the tasks |
| [OBSERVER_SHEET.md](OBSERVER_SHEET.md) | Observer | One copy per tester, filled in while watching |
| [user-test-results.csv](user-test-results.csv) | Observer | After each session, one row per tester |
| [USER_TEST_SUMMARY_TEMPLATE.md](USER_TEST_SUMMARY_TEMPLATE.md) | Team | After all sessions, for the README and the Round 3 report |

A session takes about 15 minutes: 2 to introduce, 10 for the tasks, 3 for the questions. With two people (one facilitator, one observer) five sessions fit in about 1.5 hours.

## Before the first session

- [ ] Recruit at least 5 testers who have received a client request (freelancers, students doing paid work, small-agency staff). Not team members. Note role and experience only, never names or contacts.
- [ ] Open the live app, https://brief-ready-livid-iota.vercel.app, on the laptop the testers will use. Check that **Try the demo** works.
- [ ] Create a test account with **email and password** and sign in, so the tester starts on the Paste screen. Do **not** rely on **Continue with Google** for testers: the Google consent screen is in Testing mode, so only Google accounts added as test users can sign in with it.
- [ ] Print one [OBSERVER_SHEET.md](OBSERVER_SHEET.md) per tester and one [TESTER_TASKS.md](TESTER_TASKS.md), or have them open on a second screen.
- [ ] Have a stopwatch (a phone is fine).
- [ ] Put the questions from section "Questions for the tester" of the plan into a form (Google Forms or paper), using exactly the same wording for everyone.
- [ ] Decide the participant ids in advance: P1, P2, P3 and so on.

## Before each session

- [ ] Reload the page and go to step 1, Paste. Pasted text is only kept in memory, so a reload clears the last tester's request. Check the box is empty.
- [ ] Close other tabs, notifications and any earlier tester's text.
- [ ] Fill in the top of a fresh observer sheet: participant id, date, role, number of client projects.

## Facilitator script

Read the parts in quotes word for word, so every tester hears the same thing.

**1. Welcome (2 minutes)**

> "Thanks for helping. We are testing this tool, not you. There are no wrong answers, and you can stop at any time. We will write down what you do and say, but not your name. If you use a real client request later, please remove names, prices and anything confidential first. The text you paste stays in your browser unless you choose to save it."

> "Is it OK to continue?"

Wait for a clear yes. If the answer is no, thank them and stop. Do not record anything.

> "Please think aloud as you go: say what you are looking for and what you expect to happen. I will not help during the tasks, because we want to see where the tool is unclear. If you are stuck, just say so."

**2. Task A, first review (start the stopwatch when you finish reading)**

> "Here is a message from a client. Use the tool to find out what is still unclear."

Show Task A on the handout. Stop the watch when the Review screen is showing. Write the seconds on the observer sheet.

**3. Task B, their own request**

> "Now think of a real client request you received, or make up one that sounds real. Paste or type it in and check it."

When the Review screen shows, ask:

> "Is anything here marked Confirmed that the client did not really say?"

Read every Confirmed item against their text yourself as well. Count the items that were not clearly stated. This is the most important number.

**4. Task C, send the questions**

> "Imagine you are replying to this client. Go to the questions, change them however you like, and copy the message."

Note what they unticked, reworded or added, and roughly how much of the text they changed.

**5. Task D, the reply (optional, if there is time)**

> "The client has answered. Paste this reply and see what changes."

Show Task D on the handout. Note whether they understood the list of changes without help.

**Task E, save under a client (optional, signed-in testers only)**

> "Save this brief so you can find it again under a new client called Salon test."

Note whether they found Save, the client picker and the **Clients** page without help. Delete the test client afterwards.

**6. Questions (3 minutes)**

Give them the form with the 9 questions from the plan. Do not explain the questions beyond reading them again.

**7. Close**

> "Thank you, that is really helpful. Is there anything else you want to tell us about it?"

Write down anything they say. Then delete any confidential text they pasted: reload the page, and if anything was saved, delete it from **My briefs**.

## Rules while watching

- Do not coach. If a tester is stuck for more than 60 seconds, write "stuck at ..." on the sheet, then give the smallest hint that gets them moving, and write down the hint.
- Write down what they say aloud, especially surprise, doubt and "where is ...?".
- Do not argue with a tester's opinion of a label. If they disagree with a Confirmed item, count it.

## After all sessions

1. Copy every observer sheet into one row of [user-test-results.csv](user-test-results.csv). The column names are printed beside each field on the sheet. Put any text with a comma in double quotes.
2. Run `npm run summarise` and paste its output into the summary.
3. Fill in [USER_TEST_SUMMARY_TEMPLATE.md](USER_TEST_SUMMARY_TEMPLATE.md) (save a copy as `USER_TEST_SUMMARY.md`), then update the README sections "Plan versus build" and "Evidence still to add".
4. Report the numbers as they are, including bad ones. Do not drop a tester because the result was poor.
