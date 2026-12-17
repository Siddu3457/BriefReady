import type { ReactNode } from 'react'
import { IconConfirmed, IconMissing, IconMoon, IconShield, IconSpark, IconSun, IconUnclear, Logo } from './Icons'
import { Arrow } from './Arrow'
import { useRoute } from '../lib/router'

// Split-screen layout for Sign in, Sign up and password screens: a glass-bubble brand panel on the left, the form on the right.
// The panel follows the light and dark theme.
const POINTS = [
  { Icon: IconConfirmed, title: 'Every point quoted', text: 'Confirmed means the client’s exact words say so.' },
  { Icon: IconSpark, title: 'Questions ranked by impact', text: 'Know what to ask first, ready to send.' },
  { Icon: IconShield, title: 'Yours to keep', text: 'Briefs are saved to your account only if you choose.' },
]

// Status labels in the app's own indigo and greys: solid, outlined and dashed, so they differ by shape and icon as well as by word.
const CHAT = [
  { name: 'Deliverable', quote: '“website”', word: 'Confirmed', Icon: IconConfirmed, tone: 'border border-transparent bg-[#333AB1] text-white dark:bg-[#9DA3FF] dark:text-[#111113]' },
  { name: 'Style', quote: '“modern”', word: 'Unclear', Icon: IconUnclear, tone: 'border border-[#333AB1]/60 text-[#333AB1] dark:border-[#9DA3FF]/60 dark:text-[#9DA3FF]' },
  { name: 'Pages', quote: 'not mentioned', word: 'Missing', Icon: IconMissing, tone: 'border border-dashed border-[#111113]/35 text-muted dark:border-white/35' },
]

function BrandPanel() {
  return (
    <section aria-label="About BriefReady" className="relative hidden overflow-hidden bg-canvas p-12 lg:flex lg:flex-col">
      {/* Glass bubbles: see-through, with a soft highlight and rim. They drift slowly (not at all with reduced motion);
          two pass behind the chat so its frosted glass has something to blur. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="glass-ball tint bubble-a absolute -right-12 top-[5%] size-48" />
        <span className="glass-ball bubble-b absolute right-[26%] top-[4%] size-10" />
        <span className="glass-ball bubble-c absolute left-[5%] top-[13%] size-28" />
        <span className="glass-ball tint bubble-c absolute right-[7%] top-[33%] size-20" />
        <span className="glass-ball tint bubble-b absolute left-[44%] top-[31%] size-32" />
        <span className="glass-ball tint bubble-a absolute left-[12%] top-[43%] size-24" />
        <span className="glass-ball bubble-a absolute -bottom-12 right-[10%] size-44" />
        <span className="glass-ball tint bubble-c absolute bottom-[7%] right-[3%] size-20" />
        <span className="glass-ball bubble-b absolute bottom-[30%] right-[28%] size-8" />
      </div>

      <a href="#/" className="relative flex w-fit items-center gap-3 rounded-[12px]">
        <Logo className="size-10" /><span className="serif text-[26px] font-medium leading-none">BriefReady</span>
      </a>

      <div className="relative mt-auto">
        {/* A small decorative chat showing what the product does, in frosted glass (hidden from screen readers).
            The three answers share one width and one left edge. */}
        <div aria-hidden="true" className="mb-10 w-[360px] max-w-full space-y-3">
          <div className="glass-bubble client ml-auto w-fit max-w-[90%] rounded-[22px] rounded-br-[6px] px-4 py-2.5 text-[15px] text-heading">Build a modern website quickly.</div>
          {CHAT.map(({ name, quote, word, Icon, tone }) => (
            <div key={name} className="glass-bubble flex w-full items-center justify-between gap-3 rounded-[22px] rounded-bl-[6px] py-2 pl-4 pr-2 text-[15px] text-heading">
              <span className="min-w-0"><b className="font-medium">{name}</b> <span className="text-muted">· {quote}</span></span>
              <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium ${tone}`}><Icon className="size-4" />{word}</span>
            </div>
          ))}
        </div>

        <h2 className="serif max-w-[460px] text-[48px] font-medium leading-[1.05]">Clear briefs, before the work begins.</h2>
        <p className="mt-4 max-w-[420px] text-[17px] text-muted">Paste what the client said. See what is decided, what is vague and what to ask.</p>
        <ul className="mt-8 space-y-4">
          {POINTS.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface text-heading"><Icon className="size-[18px]" /></span>
              <span><b className="block font-medium text-heading">{title}</b><span className="text-[15px] text-muted">{text}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function AuthLayout({ children, dark, onTheme, background }: { children: ReactNode; dark: boolean; onTheme: () => void; background?: ReactNode }) {
  const { path } = useRoute()
  const signup = path === '/signup'
  const sign = path === '/login'
  return (
    <div className="isolate grid min-h-app bg-surface text-ink lg:grid-cols-[1.05fr_1fr]">
      {background}
      <BrandPanel />
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-6">
          <a href="#/" className="flex items-center gap-2.5 rounded-[12px] lg:hidden"><Logo className="size-8" /><span className="serif text-[20px] font-medium leading-none">BriefReady</span></a>
          <a href="#/" className="group hidden min-h-11 items-center gap-2 rounded-full text-[15px] text-muted hover:text-heading lg:inline-flex"><Arrow dir="left" className="size-4" />Back to home</a>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            {(sign || signup) && <p className="whitespace-nowrap text-[15px] text-muted">
              <span className="hidden sm:inline">{signup ? 'Already have an account?' : 'New to BriefReady?'}{' '}</span>
              <a href={signup ? '#/login' : '#/signup'} className="link">{signup ? 'Sign in' : 'Create an account'}</a>
            </p>}
            <button type="button" onClick={onTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} className="grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:text-heading">
              {dark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="flex flex-1 items-center justify-center px-5 pb-12 outline-none sm:px-8">{children}</main>
      </div>
    </div>
  )
}
