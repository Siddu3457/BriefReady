# Whole-conversation analysis

Paste a WhatsApp chat or an email thread instead of one message. BriefReady splits it into messages, runs the same rules on each message, merges the results and flags decisions the client stated two different ways. No AI is involved.

Code: `src/engine/thread.ts`. Labelled sample threads: `src/data/threadSamples.ts` (11 threads). Tests: `src/engine/thread.test.ts`.

## What it reads
- WhatsApp exports, iPhone (`[12/01/26, 10:15] Name: text`) and Android (`12/01/2026, 09:01 - Name: text`).
- Email threads split on `From:` headers, `On … wrote:` lines, `-----Original Message-----` and `---` separators. Quoted `>` lines are read as the earlier message; repeated copies are counted once. Email addresses are never kept, only display names.
- Plain chats such as `Client: …` / `Me: …` when at least two speakers appear and one speaks twice. Field lines like `Budget: ₹30,000` are not read as speakers.
- Anything else is analysed as one message by the original engine, unchanged.

## What it does
- Each Confirmed quote is the client's exact words and names the message it came from. Every quote is checked to appear in the pasted text.
- When several people speak, the first speaker counts as the client by default. The Review screen lets you change whose messages count.
- **Contradiction**: two Confirmed statements give different values for budget, deadline, number of pages or revision rounds. **Possible change**: one of the two was said with a hedge ("maybe ₹35,000?"). Both quotes are shown with their messages; the item becomes Unclear and its question reads "Which budget stands?" until you pick one.
- Same value in a different form is not a contradiction: `₹50,000` = `Rs 50k`, `15 January` = `January 15th`, `five pages` = `5 pages`.

## What it does not catch (known limits)
- Only budget, deadline, pages and revisions are compared. Features, content, approvals and the rest are merged, never flagged (a new feature in a later message is added, not treated as a change).
- A date and a duration ("15 June" then "within 3 weeks") are never compared, because that needs today's date.
- Within one message only the first amount or date is read, so "₹60,000, not ₹40,000" is read as ₹60,000. It still raises the question when an earlier message said ₹40,000.
- Ranges ("₹20,000 to ₹30,000") are read as their first number.
- Email `Subject:` lines are skipped, so a budget only in a subject is missed.
- Message order is the order pasted; the tool does not decide which statement is newer, it asks.
- The 3,000-character paste limit still applies, so long threads must be trimmed.
