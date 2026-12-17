# Whole-conversation analysis

Paste or upload a WhatsApp chat or an email thread instead of one message. BriefReady splits it into messages, runs the same rules on each message, merges the results and flags decisions the client stated two different ways. No AI is involved.

Code: `src/engine/thread.ts`. Labelled sample threads: `src/data/threadSamples.ts` (11 threads). Tests: `src/engine/thread.test.ts`.

## What it reads
- Upload: **Upload chat or email** on the Paste screen takes a WhatsApp "Export chat" file (.txt, or the .zip WhatsApp makes when media is included; only the chat text is read) or a saved email (.txt, .eml). The file is read in the browser and never uploaded. Up to 12,000 characters are kept.
- WhatsApp exports, iPhone (`[12/01/26, 10:15] Name: text`) and Android (`12/01/2026, 09:01 - Name: text`).
- Email threads are put oldest first: by their Sent/Date headers when every message has one, otherwise a reply typed above the quoted history is treated as the newest. They split on `From:` headers, `On … wrote:` lines, `-----Original Message-----` and `---` separators. Quoted `>` lines are read as the earlier message; repeated copies are counted once. Email addresses are never kept, only display names.
- Plain chats such as `Client: …` / `Me: …` when at least two speakers appear and one speaks twice. Field lines like `Budget: ₹30,000` are not read as speakers.
- Anything else is analysed as one message by the original engine, unchanged.

## What it does
- Each Confirmed quote is the client's exact words and names the message it came from. Every quote is checked to appear in the pasted text.
- When several people speak, the first speaker counts as the client by default. The Review screen lets you change whose messages count.
- **Contradiction**: two Confirmed statements give different values for budget, deadline, number of pages or revision rounds. The latest statement wins and is Confirmed; the Review screen shows it side by side with what it replaced (struck through, with its message), and "Use this instead" switches back.
- **Possible change**: the latest value was said with a hedge ("maybe ₹35,000?"). It does not win on a "maybe": the item stays Unclear, both quotes are shown, and the question reads "Which budget stands?" until you pick one.
- Same value in a different form is not a contradiction: `₹50,000` = `Rs 50k`, `15 January` = `January 15th`, `five pages` = `5 pages`.

## What it does not catch (known limits)
- Only budget, deadline, pages and revisions are compared. Features, content, approvals and the rest are merged, never flagged (a new feature in a later message is added, not treated as a change).
- A date and a duration ("15 June" then "within 3 weeks") are never compared, because that needs today's date.
- Within one message only the first amount or date is read, so "₹60,000, not ₹40,000" is read as ₹60,000. It still raises the question when an earlier message said ₹40,000.
- Ranges ("₹20,000 to ₹30,000") are read as their first number.
- Email `Subject:` lines are skipped, so a budget only in a subject is missed.
- "Latest" means latest in the conversation order above. For emails with no dates where the newest message is at the bottom but the first message has no header, the order can come out reversed; check the message labels.
- Conversations longer than 12,000 characters are cut to the first 12,000. The AI second opinion takes the whole conversation in one request (the AI route accepts up to 12,500 characters, to leave room for masking placeholders).
- A WhatsApp zip with an unusual compression type cannot be opened; upload the .txt instead.
