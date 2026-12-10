import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { IconMoon, IconSun, Logo } from './Icons'
import { useAuth, signOut } from '../lib/auth'
import { navigate } from '../lib/router'
import { useToast } from '../lib/toast'

export default function TopBar({ dark, onTheme, onHome }: { dark: boolean; onTheme: () => void; onHome: () => void }) {
  const { user } = useAuth()
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-canvas/85 backdrop-blur-md print:hidden">
      <div className="wrap flex h-14 items-center justify-between gap-2">
        <a href="#/" onClick={onHome} className="flex items-center gap-2 rounded-lg text-[17px] font-semibold tracking-[-0.01em]"><Logo className="size-7" />BriefReady</a>
        <div className="flex items-center gap-0.5 sm:gap-2">
          <button type="button" onClick={onTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}
            className="grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:bg-raised hover:text-ink">
            {dark ? <IconSun className="size-5" /> : <IconMoon className="size-5" />}
          </button>
          {user ? <AccountMenu email={user.email} /> : <>
            <a href="#/login" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2 text-[15px] font-medium text-ink hover:underline hover:underline-offset-4 sm:px-3">Sign in</a>
            <a href="#/signup" className="btn btn-primary btn-sm min-h-9 whitespace-nowrap">Get started</a>
          </>}
        </div>
      </div>
    </header>
  )
}

// Avatar menu: opens on click or Enter/Space, arrow keys move between items, Escape closes and returns focus.
function AccountMenu({ email }: { email: string }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const notify = useToast()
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
  async function out() {
    setOpen(false)
    try { await signOut(); notify('Signed out'); navigate('/') } catch { notify('Could not sign out. Try again.') }
  }

  return (
    <div className="relative">
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls="account-menu" aria-label={`Account menu for ${email}`}
        onClick={() => setOpen(o => !o)} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true) } }}
        className="grid size-11 cursor-pointer place-items-center rounded-full">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-ink text-[15px] font-semibold uppercase text-paper">{email.charAt(0) || '?'}</span>
      </button>
      {open && <div ref={menu} id="account-menu" role="menu" aria-label="Account" onKeyDown={onKey}
        className="absolute right-0 mt-2 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-lg">
        <p className="truncate px-3 py-2 text-sm text-muted">{email}</p>
        <a role="menuitem" href="#/account" onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 text-[15px] hover:bg-raised focus-visible:bg-raised">My briefs</a>
        <button role="menuitem" type="button" onClick={out} className="block w-full cursor-pointer rounded-lg px-3 py-2.5 text-left text-[15px] hover:bg-raised focus-visible:bg-raised">Sign out</button>
      </div>}
    </div>
  )
}
