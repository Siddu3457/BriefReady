import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { IconGear, IconMenu, IconMoon, IconSun, IconX, Logo } from './Icons'
import { useAuth, signOut } from '../lib/auth'
import { navigate } from '../lib/router'
import { useToast } from '../lib/toast'

// Landing sections the links scroll to. The app uses hash routes, so these scroll in code instead of using #anchors.
export const SECTIONS = [['how', 'How it works'], ['get', 'What you get'], ['privacy', 'Privacy']] as const
export function goToSection(id: string) {
  const scroll = () => {
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }
  if (window.location.hash.replace(/^#/, '') !== '/' && window.location.hash !== '') { navigate('/'); setTimeout(scroll, 60) } else scroll()
}

export default function TopBar({ dark, onTheme, path }: { dark: boolean; onTheme: () => void; path: string }) {
  const { user } = useAuth()
  const [solid, setSolid] = useState(false)
  const [menu, setMenu] = useState(false)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  // Thin border always; the bar turns solid once the page scrolls.
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => { setMenu(false) }, [path])
  useEffect(() => { if (menu) panel.current?.querySelector<HTMLElement>('a, button')?.focus() }, [menu])
  const closeMenu = () => { setMenu(false); menuBtn.current?.focus() }
  const onMenuKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); closeMenu() } }
  const pick = (id: string) => { setMenu(false); goToSection(id) }

  const themeButton = (
    <button type="button" onClick={onTheme} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}
      className="grid size-11 cursor-pointer place-items-center rounded-[2px] text-muted hover:text-heading">
      {dark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />}
    </button>
  )

  return (
    <header className={`sticky top-0 z-40 border-b border-line transition-colors print:hidden ${solid || menu ? 'bg-canvas' : 'bg-canvas/70 backdrop-blur-sm'}`}>
      <div className="wrap flex h-[72px] items-center justify-between gap-4">
        <a href="#/" onClick={() => window.scrollTo(0, 0)} className="flex items-center gap-3 rounded-[2px]">
          <Logo className="size-8" /><span className="serif text-[24px] font-semibold leading-none">BriefReady</span>
        </a>

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {SECTIONS.map(([id, label]) => <button key={id} type="button" onClick={() => goToSection(id)} className="nav-link min-h-11 cursor-pointer text-[15px] text-ink">{label}</button>)}
          <a href="#/app" aria-current={path === '/app' ? 'page' : undefined} className="nav-link inline-flex min-h-11 items-center text-[15px] text-ink">Open the tool</a>
        </nav>

        <div className="flex items-center gap-2">
          <a href="#/settings" aria-label="AI settings" title="AI settings" aria-current={path === '/settings' ? 'page' : undefined}
            className={`grid size-11 place-items-center rounded-[2px] hover:text-heading ${path === '/settings' ? 'text-heading' : 'text-muted'}`}><IconGear className="size-5" /></a>
          {themeButton}
          <div className="hidden items-center gap-2 sm:flex">
            {user ? <AccountMenu email={user.email} /> : <>
              <a href="#/login" aria-current={path === '/login' ? 'page' : undefined} className="nav-link inline-flex min-h-11 items-center px-2 text-[15px] text-ink">Sign in</a>
              <a href="#/signup" className="btn btn-gold btn-sm min-h-10 whitespace-nowrap">Get started</a>
            </>}
          </div>
          <button ref={menuBtn} type="button" className="grid size-11 cursor-pointer place-items-center rounded-[2px] text-heading lg:hidden"
            aria-expanded={menu} aria-controls="mobile-menu" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(m => !m)}>
            {menu ? <IconX className="size-6" /> : <IconMenu className="size-6" />}
          </button>
        </div>
      </div>

      {menu && <div ref={panel} id="mobile-menu" onKeyDown={onMenuKey} className="border-t border-line bg-canvas lg:hidden">
        <nav aria-label="Mobile" className="wrap flex flex-col py-4">
          {SECTIONS.map(([id, label]) => <button key={id} type="button" onClick={() => pick(id)} className="min-h-12 cursor-pointer border-b border-line text-left text-[17px] text-ink">{label}</button>)}
          <a href="#/app" onClick={() => setMenu(false)} className="flex min-h-12 items-center border-b border-line text-[17px] text-ink">Open the tool</a>
          <a href="#/settings" onClick={() => setMenu(false)} className="flex min-h-12 items-center border-b border-line text-[17px] text-ink">AI settings</a>
          {user
            ? <>
                <a href="#/account" onClick={() => setMenu(false)} className="flex min-h-12 items-center border-b border-line text-[17px] text-ink">My briefs</a>
                <MenuSignOut onDone={() => setMenu(false)} />
              </>
            : <div className="mt-4 flex gap-3">
                <a href="#/login" onClick={() => setMenu(false)} className="btn flex-1">Sign in</a>
                <a href="#/signup" onClick={() => setMenu(false)} className="btn btn-gold flex-1">Get started</a>
              </div>}
        </nav>
      </div>}
    </header>
  )
}

function useSignOut() {
  const notify = useToast()
  return async () => {
    try { await signOut(); notify('Signed out'); navigate('/') } catch { notify('Could not sign out. Check your connection and try again.') }
  }
}

function MenuSignOut({ onDone }: { onDone: () => void }) {
  const out = useSignOut()
  return <button type="button" onClick={() => { onDone(); out() }} className="min-h-12 cursor-pointer border-b border-line text-left text-[17px] text-ink">Sign out</button>
}

// Account menu: opens on click or Enter/Space, arrow keys move between items, Escape closes and returns focus.
function AccountMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const out = useSignOut()
  const items = () => Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  function onKey(e: KeyboardEvent) {
    const list = items()
    const i = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); button.current?.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus() }
    else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus() }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1]?.focus() }
    else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div className="relative">
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls="account-menu" aria-label={`Account menu for ${email}`}
        onClick={() => setOpen(o => !o)} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }}
        className="grid size-11 cursor-pointer place-items-center rounded-full">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full border border-gold bg-primary text-[15px] font-semibold uppercase text-on-primary">{email.charAt(0) || '?'}</span>
      </button>
      {open && <div ref={menu} id="account-menu" role="menu" aria-label="Account" onKeyDown={onKey}
        className="absolute right-0 mt-2 w-64 rounded-[4px] border border-line bg-surface p-2">
        <p className="truncate px-3 py-2 text-sm text-muted">{email}</p>
        <a role="menuitem" href="#/account" onClick={() => setOpen(false)} className="block rounded-[2px] px-3 py-2.5 text-[15px] hover:bg-raised focus-visible:bg-raised">My briefs</a>
        <button role="menuitem" type="button" onClick={() => { setOpen(false); out() }} className="block w-full cursor-pointer rounded-[2px] px-3 py-2.5 text-left text-[15px] hover:bg-raised focus-visible:bg-raised">Sign out</button>
      </div>}
    </div>
  )
}
