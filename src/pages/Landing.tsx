import { useEffect, useRef } from 'react'
import { ArrowButton } from '../components/Arrow'
import HeroArt from '../components/HeroArt'
import { navigate } from '../lib/router'
import { startExample } from '../lib/snapshot'

const STEPS_INFO = [
  ['Paste', 'Drop in the message exactly as the client sent it: an email, a chat, a voice-note transcript.'],
  ['Review', 'Every decision is marked Confirmed, Unclear or Missing, and each Confirmed point quotes the client’s own words.'],
  ['Brief', 'An editable brief and deliverables checklist. Anything you add yourself is marked as yours, never the client’s.'],
  ['Ask', 'The open questions, most important first, ready to send as an email or a chat message.'],
  ['Update', 'Paste the client’s reply and see exactly what it settled, item by item.'],
]
const GETS = [
  ['A review with proof', 'Thirteen key decisions, from scope and budget to the definition of done, each with the phrase that settles it.'],
  ['An editable brief', 'Confirmed details filled in, the rest left “To be confirmed”. Copy it, download Markdown or print a clean PDF.'],
  ['Questions ranked by impact', 'Ordered by how much each answer changes scope, cost and timeline, quoting the client’s vague words back.'],
  ['A record of every change', 'Before and after, for every item a reply resolves, so nothing is quietly assumed.'],
]

// publicMode: shown to visitors who are not signed in, where the buttons lead to sign-up and sign-in.
export default function Landing({ active = true, publicMode = false }: { active?: boolean; publicMode?: boolean }) {
  const h1 = useRef<HTMLHeadingElement>(null)
  const first = useRef(true)
  useEffect(() => { if (!active) return; if (first.current) { first.current = false; return } h1.current?.focus() }, [active])

  return (
    <div hidden={!active}>
      {/* Hero */}
      <section className="wrap grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <p className="eyebrow">Client briefs, without the guesswork</p>
          <div className="rule mt-6" />
          <h1 ref={h1} tabIndex={-1} className="mt-6 text-[48px] font-semibold leading-[1.02] outline-none sm:text-[64px] lg:text-[76px]">
            Turn a rough client message into a brief you can stand behind.
          </h1>
          <p className="mt-6 max-w-[34rem] text-[18px] text-muted sm:text-[19px]">See what the client decided, what is still vague and what to ask, with their own words as proof.</p>
          <div className="mt-10 flex flex-wrap gap-4">
            {publicMode
              ? <>
                  <ArrowButton variant="primary" next className="min-h-12 px-7 text-base" onClick={() => navigate('/signup')}>Get started free</ArrowButton>
                  <ArrowButton variant="accent" className="min-h-12 px-7 text-base" onClick={() => navigate('/demo')}>Try the demo</ArrowButton>
                </>
              : <>
                  <ArrowButton variant="primary" next className="min-h-12 px-7 text-base" onClick={() => navigate('/')}>Start a brief</ArrowButton>
                  <ArrowButton variant="accent" className="min-h-12 px-7 text-base" onClick={() => { startExample(); navigate('/') }}>See an example</ArrowButton>
                </>}
          </div>
          <p className="mt-6 text-[14px] text-muted">{publicMode ? 'Free to start. Your messages are processed in your browser.' : 'Runs in your browser.'}</p>
        </div>
        <div className="hidden lg:col-span-5 lg:block">
          <HeroArt className="ml-auto w-full max-w-[440px]" />
        </div>
      </section>

      {/* How it works: heading left, numbered steps offset to the right */}
      <section id="how" aria-labelledby="how-title" className="border-t border-line">
        <div className="wrap grid gap-10 py-20 sm:py-28 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="eyebrow">Method</p>
            <h2 id="how-title" tabIndex={-1} className="mt-4 text-[44px] outline-none sm:text-[56px]">How it works</h2>
            <p className="mt-6 max-w-sm text-muted">Fixed, explainable rules, with an optional AI second opinion. A point is only Confirmed when the client’s exact words prove it, whoever found it.</p>
          </div>
          <ol className="lg:col-span-7 lg:col-start-6">
            {STEPS_INFO.map(([t, d], i) => (
              <li key={t} className="grid grid-cols-[64px_1fr] gap-4 border-t border-line py-6 first:border-t-0 first:pt-0 sm:grid-cols-[88px_1fr]">
                <span aria-hidden="true" className="figure text-[28px] leading-none">{String(i + 1).padStart(2, '0')}</span>
                <div><h3 className="font-sans text-[18px] font-semibold tracking-normal">{t}</h3><p className="mt-1 text-muted">{d}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What you get: large heading, then a staggered two-column grid */}
      <section id="get" aria-labelledby="get-title" className="border-t border-line">
        <div className="wrap py-20 sm:py-28">
          <div className="grid gap-6 lg:grid-cols-12">
            <p className="eyebrow lg:col-span-12">Deliverables</p>
            <h2 id="get-title" tabIndex={-1} className="text-[44px] outline-none sm:text-[56px] lg:col-span-7">What you get from one message</h2>
          </div>
          <ul className="mt-14 grid gap-x-16 gap-y-12 md:grid-cols-2">
            {GETS.map(([t, d], i) => (
              <li key={t} className={`border-t border-heading pt-6 ${i % 2 ? 'md:mt-20' : ''}`}>
                <p className="eyebrow">{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-3 text-[30px]">{t}</h3>
                <p className="mt-3 text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Privacy: a navy band */}
      <section id="privacy" aria-labelledby="privacy-title" className="border-y border-line bg-band text-on-band">
        <div className="wrap grid gap-10 py-20 sm:py-28 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-on-band/80">Privacy</p>
            <h2 id="privacy-title" tabIndex={-1} className="mt-4 text-[44px] !text-on-band outline-none sm:text-[56px]">Your client’s words stay with you.</h2>
          </div>
          <ul className="space-y-6 lg:col-span-5 lg:col-start-8">
            {[
              ['Processed in your browser', 'The rules run on your own device. The message leaves it only if you press an AI button, which sends it to the AI provider you chose, through our server, without storing it.'],
              ['No trackers', 'No analytics, no advertising scripts and no fonts from third parties.'],
              ['Saving is your choice', 'Accounts are optional. A brief is stored only when you sign in and press Save, and the original message only if you tick the box.'],
            ].map(([t, d]) => (
              <li key={t} className="border-t border-accent/60 pt-4">
                <h3 className="font-sans text-[17px] font-semibold tracking-normal !text-on-band">{t}</h3>
                <p className="mt-1 text-on-band/85">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="wrap py-20 text-center sm:py-28">
        <h2 className="mx-auto max-w-2xl text-[40px] sm:text-[52px]">Start with the next message you receive.</h2>
        <div className="mt-10 flex justify-center"><ArrowButton variant="primary" next className="min-h-12 px-7 text-base" onClick={() => navigate(publicMode ? '/signup' : '/')}>{publicMode ? 'Get started free' : 'Start a brief'}</ArrowButton></div>
      </section>
    </div>
  )
}
