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
    <section aria-label="About BriefReady" className="relative hidden overflow-hidden bg-[#0B0B14] p-12 text-white lg:flex lg:flex-col">
      {/* Glow */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-32 size-[520px] rounded-full bg-[#4B53E6] opacity-40 blur-[110px]" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-40 -right-24 size-[460px] rounded-full bg-[#2B31A8] opacity-50 blur-[110px]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

      <a href="#/" className="relative flex w-fit items-center gap-3 rounded-[12px]">
        <Logo className="size-10" /><span className="serif text-[26px] font-medium leading-none !text-white">BriefReady</span>
      </a>

      <div className="relative mt-auto">
        {/* A decorative preview of what the product shows (hidden from screen readers) */}
        <div aria-hidden="true" className="mb-10 max-w-[360px] space-y-2.5">
          {([['Deliverable', '“website”', 'Confirmed', IconConfirmed, 'text-[#7FE0A8]'], ['Style', '“modern”', 'Unclear', IconUnclear, 'text-[#F2C36B]'], ['Pages', 'not mentioned', 'Missing', IconMissing, 'text-[#FF9B93]']] as const).map(([n, q, w, Icon, tone]) => (
            <div key={n} className="flex items-center justify-between gap-4 rounded-[16px] border border-white/10 bg-white/[.07] px-4 py-3 backdrop-blur">
              <span className="text-[15px]"><b className="font-medium">{n}</b> <span className="text-white/70">· {q}</span></span>
              <span className={`flex items-center gap-1.5 text-[13px] font-medium ${tone}`}><Icon className="size-4" />{w}</span>
            </div>
          ))}
        </div>

        <h2 className="serif max-w-[460px] text-[48px] font-medium leading-[1.05] !text-white">Clear briefs, before the work begins.</h2>
        <p className="mt-4 max-w-[420px] text-[17px] text-white/80">Paste what the client said. See what is decided, what is vague and what to ask.</p>
        <ul className="mt-8 space-y-4">
          {POINTS.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10"><Icon className="size-[18px]" /></span>
              <span><b className="block font-medium">{title}</b><span className="text-[15px] text-white/75">{text}</span></span>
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
    <div className="grid min-h-screen bg-surface text-ink lg:grid-cols-[1.05fr_1fr]">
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
