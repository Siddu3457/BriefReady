import { IconMoon, IconSun, Logo } from './Icons'

const LINKS = [['how', 'How it works'], ['get', 'What you get'], ['privacy', 'Privacy']] as const
function scrollToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
}

// The top bar for visitors who are not signed in: logo, section links, theme, Sign in and Get started.
export default function PublicBar({ dark, onTheme, home = true }: { dark: boolean; onTheme: () => void; home?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur print:hidden">
      <div className="wrap flex h-[68px] items-center justify-between gap-2">
        <a href="#/" onClick={() => window.scrollTo(0, 0)} className="flex items-center gap-2.5 rounded-[12px]"><Logo className="size-9" /><span className="serif text-[20px] font-medium leading-none sm:text-[22px]">BriefReady</span></a>
        {home && <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map(([id, label]) => <button key={id} type="button" onClick={() => scrollToSection(id)} className="min-h-11 cursor-pointer rounded-full px-4 text-[15px] text-ink hover:bg-raised">{label}</button>)}
        </nav>}
        <div className="flex items-center gap-1 sm:gap-2">
          <button type="button" onClick={onTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} className="hidden size-11 cursor-pointer place-items-center rounded-full text-muted hover:text-heading min-[430px]:grid">
            {dark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />}
          </button>
          <a href="#/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-[15px] font-medium text-heading hover:bg-raised sm:px-4">Sign in</a>
          <a href="#/signup" className="btn btn-primary btn-sm min-h-10 whitespace-nowrap">Get started</a>
        </div>
      </div>
    </header>
  )
}
