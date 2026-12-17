// Hand-labelled conversations for whole-thread analysis. Written by hand for testing, not taken from real clients.
// `messages` is how many messages the thread should split into.
// `conflicts` lists the decisions that must be flagged (and nothing else may be flagged).
// `expect` gives the merged label for some decisions, and `from` the message a Confirmed quote must come from.
import type { Label } from '../engine/ruleEngine'

export interface KeyedThread {
  id: string
  format: 'whatsapp-ios' | 'whatsapp-android' | 'email' | 'speakers' | 'single'
  text: string
  client?: string[]
  messages: number
  conflicts: { key: string; kind: 'contradiction' | 'possible' }[]
  expect: Record<string, Label>
  from?: Record<string, number>
  // For each conflict: the quote in use by default (the latest Confirmed statement), or null when it stays open.
  wins?: Record<string, string | null>
}

export const THREAD_KEY: KeyedThread[] = [
  {
    id: 't-budget-change', format: 'whatsapp-ios',
    text: `[12/01/26, 10:15] Priya: Hi! We need a 4 page website for our bakery. Budget is ₹30,000.
[12/01/26, 10:17] Priya: It must be mobile friendly.
[14/01/26, 18:02] Priya: Spoke to my partner, the budget is now ₹45,000 and we want a booking form too.`,
    messages: 3,
    conflicts: [{ key: 'budget', kind: 'contradiction' }],
    expect: { budget: 'confirmed', pages: 'confirmed', mobile: 'confirmed', features: 'confirmed', deadline: 'missing' },
    from: { pages: 1, mobile: 2, features: 3, budget: 3 },
    wins: { budget: '₹45,000' },
  },
  {
    id: 't-deadline-change', format: 'whatsapp-android',
    text: `03/02/2026, 09:01 - Arjun Mehta: Need a landing page for the gym launch. Launch by 15 March.
03/02/2026, 09:03 - Arjun Mehta: We will provide the photos and text.
10/02/2026, 21:40 - Arjun Mehta: Change of plan, the launch moved to 28 March.`,
    messages: 3,
    conflicts: [{ key: 'deadline', kind: 'contradiction' }],
    expect: { deadline: 'confirmed', content: 'confirmed' },
    from: { content: 2, deadline: 3 },
    wins: { deadline: '28 March' },
  },
  {
    id: 't-same-value-restated', format: 'whatsapp-ios',
    text: `[05/03/26, 11:00] Meena: Budget is ₹50,000 for the online store.
[05/03/26, 11:05] Meena: Just to repeat, Rs 50k is the max.
[06/03/26, 09:00] Meena: Deadline is 20 April, and 2 rounds of revisions please.`,
    messages: 3,
    conflicts: [],
    expect: { budget: 'confirmed', deadline: 'confirmed', revisions: 'confirmed' },
    from: { budget: 1, deadline: 3, revisions: 3 },
  },
  {
    id: 't-email-pages-change', format: 'email',
    text: `From: Kavya Rao <kavya@example.com>
Sent: Monday, 9 March 2026 10:12
Subject: Website for the clinic

Hello, we need a 5 page website for our dental clinic with online payments. 2 rounds of revisions is fine.

From: Kavya Rao <kavya@example.com>
Sent: Thursday, 12 March 2026 16:40
Subject: Re: Website for the clinic

Sorry, after talking to the doctors we only need 3 pages. Everything else stays the same.`,
    messages: 2,
    conflicts: [{ key: 'pages', kind: 'contradiction' }],
    expect: { pages: 'confirmed', features: 'confirmed', revisions: 'confirmed' },
    from: { features: 1, revisions: 1, pages: 2 },
    wins: { pages: '3 pages' },
  },
  {
    id: 't-gmail-quoted', format: 'email',
    text: `Thanks. One change: the budget is ₹60,000, not ₹40,000 as I said before.

On Tue, 17 Mar 2026 at 09:30, Rahul Verma <rahul@example.com> wrote:
> We want a portfolio site with a gallery. Budget is ₹40,000.
> Deadline is 30 April.`,
    messages: 2,
    // Message 1 says "₹60,000, not ₹40,000"; the engine reads the first amount per message, so it still asks which stands.
    conflicts: [{ key: 'budget', kind: 'contradiction' }],
    // The reply is typed above the quoted history, so the quoted message is the older one (message 1).
    expect: { budget: 'confirmed', deadline: 'confirmed', features: 'confirmed' },
    from: { deadline: 1, features: 1, budget: 2 },
    wins: { budget: '₹60,000' },
  },
  {
    id: 't-hedged-later', format: 'whatsapp-ios',
    text: `[20/03/26, 14:00] Sana: Budget is ₹25,000 for the salon website.
[21/03/26, 08:10] Sana: Hmm maybe ₹35,000 if you add a booking system?`,
    messages: 2,
    conflicts: [{ key: 'budget', kind: 'possible' }],
    // The booking system is asked as a question, so it stays Unclear too.
    expect: { budget: 'unclear', features: 'unclear' },
    wins: { budget: null },
  },
  {
    id: 't-freelancer-quote', format: 'whatsapp-ios',
    client: ['Neha'],
    text: `[01/04/26, 10:00] Neha: We need a website for our cafe. Budget is ₹20,000.
[01/04/26, 10:30] Ravi: I can do it for ₹28,000 with a contact form included.
[01/04/26, 11:00] Neha: Ok. It must be responsive.`,
    messages: 3,
    // Only Neha (the client) counts, so Ravi's price is not a client contradiction.
    conflicts: [],
    expect: { budget: 'confirmed', mobile: 'confirmed', features: 'missing' },
    from: { budget: 1, mobile: 3 },
  },
  {
    id: 't-speakers', format: 'speakers',
    text: `Client: Hi, we need a 6 page website for the school.
Me: Sure, what is the deadline?
Client: Deadline is 10 May. We have a logo.
Me: Great, how many revisions?
Client: 3 revisions.`,
    client: ['Client'],
    messages: 5,
    conflicts: [],
    expect: { pages: 'confirmed', deadline: 'confirmed', brand: 'confirmed', revisions: 'confirmed', budget: 'missing' },
    from: { pages: 1, deadline: 3, brand: 3, revisions: 5 },
  },
  {
    id: 't-mixed-kinds', format: 'whatsapp-ios',
    text: `[02/05/26, 10:00] Omar: Need the app done by 15 June.
[05/05/26, 12:00] Omar: Actually can you finish within 3 weeks?`,
    messages: 2,
    // A date and a duration cannot be compared without knowing today's date, so no flag (a known limit).
    conflicts: [],
    expect: { deadline: 'confirmed' },
    from: { deadline: 1 },
  },
  {
    id: 't-revisions-change', format: 'whatsapp-android',
    text: `11/05/2026, 15:00 - Lata: Logo for my podcast, 2 revisions please.
12/05/2026, 09:00 - Lata: Make that 4 revisions, my co-host wants a say too.`,
    messages: 2,
    conflicts: [{ key: 'revisions', kind: 'contradiction' }],
    expect: { revisions: 'confirmed' },
    wins: { revisions: '4 revisions' },
  },
  {
    id: 't-outlook-top-posted', format: 'email',
    text: `Hi, small update: the deadline is now 5 June. Thanks!

-----Original Message-----
From: Dev Anand
Subject: Shop website

We need an online store. Deadline is 20 May. We will provide the photos.`,
    messages: 2,
    // No dates in the headers, and the newest reply sits on top, so the order is reversed: the reply is message 2.
    conflicts: [{ key: 'deadline', kind: 'contradiction' }],
    expect: { deadline: 'confirmed', content: 'confirmed' },
    from: { deadline: 2, content: 1 },
    wins: { deadline: '5 June' },
  },
  {
    id: 't-field-lines-not-chat', format: 'single',
    text: `Project: website for our shop
Budget: ₹30,000
Deadline: 15 January
Pages: Home, Products, Contact`,
    messages: 1,
    conflicts: [],
    expect: { budget: 'confirmed', deadline: 'confirmed' },
  },
]

// The "WhatsApp thread" sample on the Paste screen.
export const SAMPLE_THREAD = THREAD_KEY[0].text
