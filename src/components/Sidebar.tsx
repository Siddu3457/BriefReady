import { LegalLinks } from '../pages/Legal'
import { IconChat, IconConfirmed, IconDoc, IconGear, IconMoon, IconPaste, IconRefresh, IconSave, IconSun, IconTick, IconInfo, IconUsers, Logo } from './Icons'
import HowItWorks from './HowItWorks'
import { signOut, useAuth } from '../lib/auth'
import { navigate } from '../lib/router'
import { useNav } from '../lib/nav'
import { useToast } from '../lib/toast'

const STEPS = [
  { name: 'Paste', Icon: IconPaste },
  { name: 'Review', Icon: IconConfirmed },
  { name: 'Brief', Icon: IconDoc },
  { name: 'Ask', Icon: IconChat },
  { name: 'Update', Icon: IconRefresh },
]

const itemBase = 'flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left text-[15px]'

// The app's left sidebar: the five steps, tools, and the account. Used as a fixed column on desktop and as a drawer on mobile.
// On desktop it can be collapsed to an icon rail (`collapsed`); every icon then keeps its name as a tooltip and for screen readers.
export default function Sidebar({ dark, onTheme, path, onNavigate, collapsed = false, onToggle, onHide }: { dark: boolean; onTheme: () => void; path: string; onNavigate: () => void; collapsed?: boolean; onToggle?: () => void; onHide?: () => void }) {
  const nav = useNav()
  const { user, configured } = useAuth()
  const notify = useToast()
  const inApp = path === '/' || path === '/app'

  function goStep(i: number) {
    onNavigate()
    if (!inApp) navigate('/')
    nav.go(i)
  }
  async function out() {
    onNavigate()
    try { await signOut(); notify('Signed out'); navigate('/') } catch { notify('Could not sign out. Check your connection and try again.') }
  }
  const c = collapsed
  const item = c ? 'flex min-h-11 w-11 items-center justify-center rounded-[12px] text-[15px]' : itemBase
  const label = (t: string) => <span className={c ? 'sr-only' : ''}>{t}</span>
  const link = (href: string, text: string, Icon: typeof IconGear, current: boolean) => (
    <a href={href} onClick={onNavigate} aria-current={current ? 'page' : undefined} title={c ? text : undefined}
      className={`${item} ${current ? 'bg-surface font-medium text-heading shadow-[0_0_0_1px_var(--color-line)]' : 'text-ink hover:bg-surface'}`}>
      <Icon className="size-[18px] shrink-0" />{label(text)}
    </a>
  )
  const toggle = onToggle && (
    <button type="button" onClick={onToggle} aria-expanded={!c} aria-label={c ? 'Expand sidebar' : 'Collapse sidebar'} title={c ? 'Expand sidebar' : 'Collapse sidebar'}
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-[12px] text-muted hover:bg-surface hover:text-heading">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[18px]">
        <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" />{c ? <path d="m13 10 2 2-2 2" /> : <path d="m16 10-2 2 2 2" />}
      </svg>
    </button>
  )

  const hide = onHide && (
    <button type="button" data-sidebar-hide onClick={onHide} aria-label="Hide sidebar" title="Hide sidebar (Ctrl+\)"
      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-[12px] text-muted hover:bg-surface hover:text-heading">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[18px]">
        <path d="m15 6-6 6 6 6" /><path d="M5 5v14" />
      </svg>
    </button>
  )

  return (
    <div className={`flex h-full flex-col gap-4 ${c ? 'items-center px-2 py-4' : 'p-4'}`}>
      <div className={`flex min-w-0 items-center gap-1 ${c ? 'flex-col' : 'justify-between'}`}>
        <a href="#/" onClick={() => { onNavigate(); nav.go(0) }} className="flex min-w-0 items-center gap-2.5 rounded-[12px] px-1 py-1" aria-label={c ? 'BriefReady home' : undefined} title={c ? 'BriefReady' : undefined}>
          <Logo className="size-9" />{!c && <span className="serif truncate text-[21px] font-medium leading-none">BriefReady</span>}
        </a>
        <span className={`flex shrink-0 ${c ? 'flex-col' : ''}`}>{toggle}{hide}</span>
      </div>

      <nav aria-label="Steps">
        {!c && <p className="quiet-label mb-2 px-3">Workflow</p>}
        <ol className="space-y-1">
          {STEPS.map(({ name, Icon }, i) => {
            const enabled = i === 0 || (nav.has && i <= nav.reached)
            const current = inApp && nav.step === i
            const done = enabled && i > 0 && i < nav.step
            const state = current ? ' (current step)' : !enabled ? ' (not available yet)' : done ? ' (done)' : ''
            return (
              <li key={name}>
                <button type="button" disabled={!enabled} onClick={() => goStep(i)} aria-current={current ? 'step' : undefined} title={c ? `${i + 1}. ${name}` : undefined}
                  className={`${item} cursor-pointer disabled:cursor-not-allowed ${current ? 'bg-surface font-medium text-heading shadow-[0_0_0_1px_var(--color-line)]' : enabled ? 'text-ink hover:bg-surface' : 'text-muted opacity-70'}`}>
                  <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-medium ${current ? 'bg-primary text-on-primary' : 'border border-line text-muted'}`}>
                    {done ? <IconTick className="size-3.5 text-heading" /> : i + 1}
                  </span>
                  {!c && <Icon className="size-[18px] shrink-0 text-muted" />}
                  <span className={c ? 'sr-only' : ''}>{name}<span className="sr-only">{state}</span></span>
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <nav aria-label="Tools">
        {!c && <p className="quiet-label mb-2 px-3">Tools</p>}
        <ul className="space-y-1">
          <li>{link('#/settings', 'AI settings', IconGear, path === '/settings')}</li>
          {configured && <li>{link('#/account', 'My briefs', IconSave, path === '/account')}</li>}
          {configured && <li>{link('#/clients', 'Clients', IconUsers, path === '/clients' || path === '/client')}</li>}
          <li>{link('#/about', 'How it works', IconInfo, path === '/about')}</li>
        </ul>
      </nav>

      <div className={`mt-auto space-y-3 ${c ? 'flex flex-col items-center' : ''}`}>
        {c
          ? (user
            ? <a href={configured ? '#/account' : '#/'} onClick={onNavigate} title={`${user.email} (expand the sidebar to sign out)`} aria-label={`Signed in as ${user.email}`} className="grid size-11 place-items-center rounded-full bg-primary text-[15px] font-medium uppercase text-on-primary">{user.email.charAt(0) || '?'}</a>
            : <a href="#/login" onClick={onNavigate} title="Sign in" aria-label="Sign in" className="grid size-11 place-items-center rounded-full border border-line bg-surface text-heading hover:border-field">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[18px]"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l4-4-4-4M14 12H4" /></svg>
              </a>)
          : user
            ? <div className="rounded-[18px] border border-line bg-surface p-3">
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-[15px] font-medium uppercase text-on-primary">{user.email.charAt(0) || '?'}</span>
                <p className="min-w-0 truncate text-[14px]" title={user.email}>{user.email}</p>
              </div>
              <button type="button" onClick={out} className="btn btn-sm mt-3 w-full">Sign out</button>
            </div>
          : <div className="rounded-[18px] border border-line bg-surface p-3">
              <p className="text-center text-[15px] font-medium text-heading">Keep your briefs</p>
              <p className="mt-1 text-center text-[13px] text-muted">Sign in to save them. No account needed to use the tool.</p>
              <div className="mt-3 grid gap-2">
                <a href="#/signup" onClick={onNavigate} className="btn btn-primary btn-sm">Get started</a>
                <a href="#/login" onClick={onNavigate} className="btn btn-sm">Sign in</a>
              </div>
            </div>}
        <div className="space-y-1">
          <button type="button" onClick={onTheme} title={c ? (dark ? 'Light mode' : 'Dark mode') : undefined} className={`${c ? 'grid size-11 place-items-center' : 'flex min-h-11 w-full items-center gap-3 px-3'} cursor-pointer rounded-[12px] text-[15px] text-ink hover:bg-surface`}>
            {dark ? <IconSun className="size-[18px] text-muted" /> : <IconMoon className="size-[18px] text-muted" />}{label(dark ? 'Light mode' : 'Dark mode')}
          </button>
          {c ? <HowItWorks iconOnly /> : <div className="flex min-h-11 items-center gap-3 px-3"><IconInfo className="size-[18px] shrink-0 text-muted" /><HowItWorks /></div>}
        </div>
        {!c && <p className="px-2 text-[12px] text-muted">A draft for your review, not a contract.</p>}
        {!c && <LegalLinks className="block px-2 text-[12px] text-muted" />}
      </div>
    </div>
  )
}
