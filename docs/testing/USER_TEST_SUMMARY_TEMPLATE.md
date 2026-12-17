# User test summary (template)

Copy this file to `USER_TEST_SUMMARY.md` and replace every `[fill in]`. Keep it to one page. Report counts ("3 of 5"), not only percentages, and keep bad results in.

**Dates:** [fill in] · **Testers:** [fill in] · **Run by:** [fill in, team members' first names] · **App version:** [fill in, commit hash or date of the live site]

## Who took part

[fill in: how many testers, their roles and experience, for example "2 solo freelancers (4-10 projects), 2 students (1-3), 1 agency designer (10+)". How they were found, for example "from our Round 1 survey". No names.]

## Results against our targets

Paste the output of `npm run summarise` below, then fill in the table from it.

```
[paste npm run summarise output]
```

| Target from Round 1 | Result | Met? |
|---|---|---|
| At least 4 of 5 testers would send the questions with small edits | [fill in] of [fill in] | [yes / no] |
| First review in under a minute | [fill in] of [fill in] timed, median [fill in] s | [yes / no] |
| Nothing shown as Confirmed that the client did not say | [fill in] items in total, seen by [fill in] of [fill in] testers | [yes / no] |

Other scores (1 to 5, mean): labels matched [fill in], useful [fill in], easy [fill in]. Would use before quoting: [fill in] yes, [fill in] maybe, [fill in] no.

## The three biggest problems

| # | What happened (how many testers) | What we changed | Commit |
|---|---|---|---|
| 1 | [fill in] | [fill in, or "not yet fixed"] | [fill in] |
| 2 | [fill in] | [fill in] | [fill in] |
| 3 | [fill in] | [fill in] | [fill in] |

## What testers liked

[fill in: one or two short points, with how many said it]

## What we could not test

[fill in, for example: screen-reader users, non-English requests, testers on phones, long real client threads]

## Honesty notes

- Small sample: these results show problems, not statistics.
- [fill in: anything that may have affected the results, for example "two testers knew a team member", "P3 ran out of time before Task D"]
