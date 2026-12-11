import type { ReactNode } from 'react'
import { IconConfirmed, IconMissing, IconShield, IconSpark, IconUnclear, Logo } from './Icons'
import { Arrow } from './Arrow'
import { useRoute } from '../lib/router'

// Split-screen layout for Sign in, Sign up and password screens: a glowing brand panel on the left,
// the form on the right. The panel keeps its own dark colours in both themes (it is a brand surface).
const POINTS = [
  { Icon: IconConfirmed, title: 'Every point quoted', text: 'Confirmed means the client’s exact words say so.' },
  { Icon: IconSpark, title: 'Questions ranked by impact', text: 'Know what to ask first, ready to send.' },
  { Icon: IconShield, title: 'Yours to keep', text: 'Briefs are saved to your account only if you choose.' },
]

function BrandPanel() {
  return (
    <section aria-label="About BriefReady" className="relative hidden overflow-hidden bg-[#111113] p-12 text-white lg:flex lg:flex-col">
      {/* Floating bubbles in the app's colours. They drift slowly (not at all with reduced motion) and stay clear of the text. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="bubble-a absolute -right-10 top-[6%] size-44 rounded-full bg-[#333AB1]" />
        <span className="bubble-b absolute right-[24%] top-[3%] size-6 rounded-full bg-white/90" />
        <span className="bubble-c absolute right-[8%] top-[34%] size-16 rounded-full border border-white/25" />
        <span className="bubble-b absolute left-[6%] top-[14%] size-24 rounded-full bg-[#1D1F3F]" />
        <span className="bubble-c absolute left-[40%] top-[10%] size-3 rounded-full bg-[#333AB1]" />
        <span className="bubble-a absolute -bottom-10 right-[12%] size-36 rounded-full bg-[#1D1F3F]" />
        <span className="bubble-c absolute bottom-[8%] right-[4%] size-20 rounded-full bg-[#333AB1]" />
        <span className="bubble-b absolute bottom-[26%] right-[30%] size-5 rounded-full border border-white/30" />
        <span className="bubble-a absolute bottom-[36%] right-[10%] size-8 rounded-full bg-white/15" />
      </div>

      <a href="#/" className="relative flex w-fit items-center gap-3 rounded-[12px]">
        <Logo className="size-10" /><span className="serif text-[26px] font-medium leading-none !text-white">BriefReady</span>
      </a>

      <div className="relative mt-auto">
        {/* A small decorative chat showing what the product does (hidden from screen readers) */}
        <div aria-hidden="true" className="mb-10 max-w-[400px] space-y-3">
          <div className="bubble-b ml-auto w-fit max-w-[88%] rounded-[22px] rounded-br-[6px] bg-[#333AB1] px-4 py-2.5 text-[15px] text-white">Build a modern website quickly.</div>
          {([['Deliverable', '“website”', 'Confirmed', IconConfirmed, 'bg-[#E8F5EC] text-[#1D7A46]', 'bubble-a'], ['Style', '“modern”', 'Unclear', IconUnclear, 'bg-[#FFF4DB] text-[#8A5A00]', 'bubble-c ml-6'], ['Pages', 'not mentioned', 'Missing', IconMissing, 'bg-[#FDECEA] text-[#B42318]', 'bubble-b ml-2']] as const).map(([n, q, w, Icon, tone, extra]) => (
            <div key={n} className={`flex w-fit items-center gap-3 rounded-[22px] rounded-bl-[6px] bg-white py-2 pl-4 pr-2 text-[15px] text-[#111113] ${extra}`}>
              <span><b className="font-medium">{n}</b> <span className="text-[#5B5F66]">· {q}</span></span>
              <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-medium ${tone}`}><Icon className="size-4" />{w}</span>
            </div>
          ))}
        </div>

        <h2 className="serif max-w-[460px] text-[48px] font-medium leading-[1.05] !text-white">Clear briefs, before the work begins.</h2>
        <p className="mt-4 max-w-[420px] text-[17px] text-white/85">Paste what the client said. See what is decided, what is vague and what to ask.</p>
        <ul className="mt-8 space-y-4">
          {POINTS.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10"><Icon className="size-[18px]" /></span>
              <span><b className="block font-medium">{title}</b><span className="text-[15px] text-white/80">{text}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { path } = useRoute()
  const signup = path === '/signup'
  const sign = path === '/login'
  return (
    <div className="grid min-h-app bg-surface text-ink lg:grid-cols-[1.05fr_1fr]">
      <BrandPanel />
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 sm:py-6">
          <a href="#/" className="flex items-center gap-2.5 rounded-[12px] lg:hidden"><Logo className="size-8" /><span className="serif text-[20px] font-medium leading-none">BriefReady</span></a>
          <a href="#/" className="group hidden min-h-11 items-center gap-2 rounded-full text-[15px] text-muted hover:text-heading lg:inline-flex"><Arrow dir="left" className="size-4" />Back to home</a>
          {(sign || signup) && <p className="ml-auto whitespace-nowrap text-[15px] text-muted">
            <span className="hidden sm:inline">{signup ? 'Already have an account?' : 'New to BriefReady?'}{' '}</span>
            <a href={signup ? '#/login' : '#/signup'} className="link">{signup ? 'Sign in' : 'Create an account'}</a>
          </p>}
        </header>
        <main id="main" tabIndex={-1} className="flex flex-1 items-center justify-center px-5 pb-12 outline-none sm:px-8">{children}</main>
      </div>
    </div>
  )
}
