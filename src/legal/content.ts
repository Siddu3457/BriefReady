// Privacy Policy and Terms: one source for both the in-app pages (#/privacy, #/terms) and the plain HTML copies
// at /privacy and /terms that vite.config.ts writes at build time (those are the links to give Google's OAuth consent screen).
// Keep this file free of React and browser code, so the build config can import it.
//
// Every statement here describes what the code actually does. If you change what is stored or sent, change this too.
// Inline links use [text](url). A block that is an array is a bullet list.

// TODO(team): put a real contact email here. Until then the pages point people to the repository's issues page.
export const CONTACT_EMAIL = ''
export const REPO_ISSUES = 'https://github.com/Siddu3457/BriefReady/issues'
export const UPDATED = '17 December 2026'

export type Block = string | string[]
export type Section = { heading: string; blocks: Block[] }
export type LegalDoc = { slug: 'privacy' | 'terms'; title: string; intro: string; sections: Section[] }

const contact = CONTACT_EMAIL
  ? `Email [${CONTACT_EMAIL}](mailto:${CONTACT_EMAIL}).`
  : `Open an issue on the project's [GitHub page](${REPO_ISSUES}). A contact email will be added here.`

export const PRIVACY: LegalDoc = {
  slug: 'privacy',
  title: 'Privacy Policy',
  intro: 'BriefReady helps freelancers and small studios turn a rough client message into a clear brief. It is built by Team No Guess Work as a hackathon project. This page explains, in plain words, what BriefReady stores, what it sends to other services, and what you can do about it.',
  sections: [
    {
      heading: 'The short version',
      blocks: [[
        'The rules that read a client message run in your browser. The message is not sent anywhere unless you press an AI button or save a brief.',
        'If you create an account, we store your email address, and the briefs and clients you choose to save.',
        'We do not sell your data, show ads, or use analytics or tracking scripts.',
        'You can delete any saved brief, or your whole account and everything in it, from the My briefs page.',
      ]],
    },
    {
      heading: 'What we store when you have an account',
      blocks: [
        'Accounts and saved data are kept in [Supabase](https://supabase.com), our database and sign-in provider. Each row is protected so that only your own account can read or change it.',
        [
          'Your account: your email address, and your password in hashed form (we never see it). If you sign in with Google, Supabase also keeps the name and profile picture link that Google shares, and a record that the account is linked to Google.',
          'Saved briefs: the title, the brief itself (the review findings, brief fields, checklist and questions), and when it was saved. The original client message is saved only if you tick the box to keep it.',
          'Clients: if you use the Clients page, the details you type in for each client (name, and optionally email, phone, company and notes), and which briefs belong to them.',
        ],
        'Nothing is saved to your account unless you press Save or add a client yourself.',
      ],
    },
    {
      heading: 'Signing in with Google',
      blocks: [
        'If you choose Continue with Google, Google confirms who you are and shares your basic profile with BriefReady: your email address, your name and your profile picture. We use these only to create your account and sign you in.',
        'BriefReady does not ask for, and cannot reach, your Gmail, Drive, Contacts, Calendar or any other Google data. We do not sell or share the information Google provides, and we do not use it for advertising.',
      ],
    },
    {
      heading: 'What is sent to AI services',
      blocks: [
        'AI help is optional and needs you to be signed in. Nothing goes to an AI service until you press an AI button. “See what’s sent” beside it shows exactly what the AI will get.',
        [
          'AI second opinion: the client message you pasted is sent to the AI model, so it can check the review.',
          'Polish questions: the questions you chose are sent, so the AI can reword them as an email or chat message.',
        ],
        'These requests go through our own server, which holds the AI keys and passes the text on. Our server does not store or log the text. The AI provider is [Google Gemini](https://ai.google.dev), and the site may also be set up to use [Groq](https://groq.com) or [OpenRouter](https://openrouter.ai); the AI settings page shows which are connected.',
        'Those providers handle the text under their own terms. BriefReady uses their free tiers, and a free tier may allow the provider to keep the text and use it to improve its products. Before the text leaves your browser, BriefReady hides email addresses, phone numbers, links, exact amounts of money, card numbers, Aadhaar-style ID numbers and PAN numbers, replacing each with a placeholder such as [email 1] or [amount 1]. You see the text exactly as the AI will get it, with the placeholders highlighted, before you press Send. Our server hides the same details again as a safety net. The real details are put back into the AI answer on your screen only.',
        'Masking finds these details by their shape, so it can miss some, and it does not hide names, addresses or other words. Remove anything else you do not want shared before you press Send.',
        'Each account can make a limited number of AI requests per hour, to keep the service fair and within its free limits.',
        'Client details from the Clients page are never sent to an AI service.',
      ],
    },
    {
      heading: 'What stays in your browser',
      blocks: [
        'BriefReady keeps a few small items in your browser\'s own storage, not on our servers: your light or dark theme, your AI settings, whether you have seen the welcome guide, and your sign-in session. While you sign in, the brief you are working on is kept for that browser tab so it is not lost, and is removed once you are back. BriefReady does not use advertising or tracking cookies.',
      ],
    },
    {
      heading: 'Hosting',
      blocks: [
        'The site is hosted on [Vercel](https://vercel.com). Like any web host, Vercel receives basic request details such as your IP address and browser type when you load a page, and may keep them in short-lived logs for security and to keep the site running. We do not use these details to identify you.',
      ],
    },
    {
      heading: 'How long we keep it, and how to delete it',
      blocks: [
        'Saved briefs and clients stay until you delete them. You can delete a single brief from My briefs, or use Delete my account to remove your login together with every brief and client saved under it. Our providers may keep backup copies for a limited time before they are overwritten.',
        'You can also ask us to see, correct or delete your data using the contact details below.',
      ],
    },
    {
      heading: 'Children',
      blocks: ['BriefReady is a work tool for people dealing with clients. It is not meant for children, and we do not knowingly collect data from them.'],
    },
    {
      heading: 'Changes to this policy',
      blocks: ['If what BriefReady stores or shares changes, we will update this page and the date at the top.'],
    },
    { heading: 'Contact', blocks: [`Questions about your data or this policy? ${contact}`] },
  ],
}

export const TERMS: LegalDoc = {
  slug: 'terms',
  title: 'Terms of Use',
  intro: 'These terms cover your use of BriefReady, a free tool built by Team No Guess Work as a hackathon project. By using BriefReady or creating an account, you agree to them.',
  sections: [
    {
      heading: 'What BriefReady is',
      blocks: ['BriefReady reads a client message and suggests what is confirmed, unclear or missing, a draft brief, and questions to ask. Everything it produces is a draft for your review, not a contract, a quote or professional advice. Check it before you rely on it or send it to anyone.'],
    },
    {
      heading: 'AI suggestions',
      blocks: ['The optional AI features use outside AI models, which can be wrong. BriefReady checks that every quote an AI returns really appears in the message, but you are still responsible for what you accept. See the [Privacy Policy](#/privacy) for what is sent to AI services.'],
    },
    {
      heading: 'Your account',
      blocks: [[
        'Keep your password safe. You are responsible for what happens under your account.',
        'You can stop using BriefReady and delete your account at any time from the My briefs page.',
      ]],
    },
    {
      heading: 'Your content',
      blocks: [
        'The messages, briefs and client details you put into BriefReady stay yours. We use them only to run the service for you, as described in the Privacy Policy.',
        'Only paste or save information you have the right to use. Your clients\' messages may include their personal details, so treat them with the same care you would anywhere else.',
      ],
    },
    {
      heading: 'Fair use',
      blocks: ['Do not use BriefReady to break the law, to harm others, to get into accounts or data that are not yours, or to overload or attack the service or the AI features. We may limit or close an account that does.'],
    },
    {
      heading: 'No guarantees',
      blocks: ['BriefReady is a free project provided as it is, without any promise that it will be available, error-free or fit for a particular purpose. Keep your own copy of anything important. As far as the law allows, the team is not responsible for losses that come from using it.'],
    },
    {
      heading: 'Changes',
      blocks: ['We may change these terms, or change or stop the service. If the terms change, we will update this page and the date at the top.'],
    },
    { heading: 'Contact', blocks: [`Questions about these terms? ${contact}`] },
  ],
}

// [text](url) -> parts, shared by the React page and the static HTML writer.
export type Part = { text: string; href?: string }
export function parseInline(s: string): Part[] {
  const out: Part[] = []
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push({ text: s.slice(last, m.index) })
    out.push({ text: m[1], href: m[2] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ text: s.slice(last) })
  return out
}

// Plain, script-free HTML for /privacy and /terms, so anyone (and Google's review) can read them without JavaScript.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inlineHtml = (s: string) => parseInline(s).map(p => p.href
  ? `<a href="${esc(p.href.startsWith('#/') ? '/' + p.href : p.href)}">${esc(p.text)}</a>`
  : esc(p.text)).join('')

export function legalHtml(doc: LegalDoc): string {
  const other = doc.slug === 'privacy' ? { href: '/terms', label: 'Terms of Use' } : { href: '/privacy', label: 'Privacy Policy' }
  const body = doc.sections.map(s => `<h2>${esc(s.heading)}</h2>\n` + s.blocks.map(b => Array.isArray(b)
    ? `<ul>${b.map(li => `<li>${inlineHtml(li)}</li>`).join('')}</ul>`
    : `<p>${inlineHtml(b)}</p>`).join('\n')).join('\n')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)} · BriefReady</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
body{margin:0;font:17px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1c1d2b;background:#fff}
main{max-width:720px;margin:0 auto;padding:48px 20px 80px}
h1{font-size:40px;line-height:1.1;margin:24px 0 8px}h2{font-size:22px;margin:36px 0 8px}
a{color:#4338ca}.muted{color:#5b5e72;font-size:15px}nav a{margin-right:16px}
@media (prefers-color-scheme:dark){body{background:#12131c;color:#e6e7ef}a{color:#a5b4fc}.muted{color:#a3a6b8}}
</style>
</head>
<body>
<main>
<nav class="muted"><a href="/">BriefReady home</a><a href="${other.href}">${other.label}</a></nav>
<h1>${esc(doc.title)}</h1>
<p class="muted">Last updated ${UPDATED}</p>
<p>${inlineHtml(doc.intro)}</p>
${body}
</main>
</body>
</html>
`
}
