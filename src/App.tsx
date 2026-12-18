import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import Workspace from './Workspace'
import Landing from './pages/Landing'
import Sidebar from './components/Sidebar'
import Account from './pages/Account'
import AiSettings from './pages/AiSettings'
import Clients from './pages/Clients'
import ClientPage from './pages/ClientPage'
import { CheckEmailPage, ForgotPage, LoginPage, ResetPage, SignupPage } from './pages/AuthPages'
import { IconMenu, IconX, Logo } from './components/Icons'
import AuthLayout from './components/AuthLayout'
import PublicBar from './components/PublicBar'
import Legal, { LegalLinks } from './pages/Legal'
import { AuthProvider, useAuth } from './lib/auth'
import { navigate, rememberReturn, useRoute } from './lib/router'
import { ToastProvider } from './lib/toast'

// The moving 3D background loads after the page, in its own small file, so it never delays the first screen.
const Background3D = lazy(() => import('./components/Background3D'))

const THEME_KEY = 'briefready-theme'
const RAIL_KEY = 'briefready-sidebar-collapsed'
const HIDE_KEY = 'briefready-sidebar-hidden'
const keep = (k: string, on: boolean) => { try { localStorage.setItem(k, on ? '1' : '0') } catch { /* storage blocked */ } }
const kept = (k: string) => { try { return localStorage.getItem(k) === '1' } catch { return false } }
const AUTH_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password', '/check-email']
const LEGAL_PATHS = ['/privacy', '/terms']

// Light or dark: the user's saved choice if there is one, otherwise the computer's setting.
function initialDark(): boolean {
  try { const saved = localStorage.getItem(THEME_KEY); if (saved) return saved === 'dark' } catch { /* storage blocked */ }
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

function Shell() {
  // Desktop sidebar: full, collapsed to an icon rail, or hidden. The choice is kept in this browser.
  // Ctrl+\ (Cmd+\ on a Mac) hides and shows it.
  const [railed, setRailed] = useState(() => kept(RAIL_KEY))
  const [hidden, setHidden] = useState(() => kept(HIDE_KEY))
  const showBtn = useRef<HTMLButtonElement>(null)
  const toggleRail = () => setRailed(r => { keep(RAIL_KEY, !r); return !r })
  const setHide = (h: boolean) => {
    keep(HIDE_KEY, h); setHidden(h)
    // Keep focus on the control that brings the sidebar back (or the toggle that hides it again)
    requestAnimationFrame(() => (h ? showBtn.current : document.querySelector<HTMLElement>('[data-sidebar-hide]'))?.focus())
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '\\' && (e.ctrlKey || e.metaKey) && !e.altKey && window.matchMedia?.('(min-width: 1024px)').matches) {
        e.preventDefault(); setHidden(h => { keep(HIDE_KEY, !h); return !h })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const route = useRoute()
  const { configured, ready, user } = useAuth()
  const [dark, setDark] = useState(initialDark)
  const [drawer, setDrawer] = useState(false)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const follow = (e: MediaQueryListEvent) => { try { if (localStorage.getItem(THEME_KEY)) return } catch { /* ignore */ } setDark(e.matches) }
    mq?.addEventListener('change', follow)
    return () => mq?.removeEventListener('change', follow)
  }, [])
  function toggleTheme() {
    const next = !dark
    setDark(next)
    try { localStorage.setItem(THEME_KEY, next ? 'dark' : 'light') } catch { /* storage blocked: still works for this visit */ }
  }

  // Mobile drawer: focus moves in, Escape closes and focus returns to the menu button.
  useEffect(() => { setDrawer(false) }, [route.path])
  useEffect(() => { if (drawer) drawerRef.current?.querySelector<HTMLElement>('button:not(:disabled), a')?.focus() }, [drawer])
  const closeDrawer = () => { setDrawer(false); menuBtn.current?.focus() }

  // When accounts are set up, the tools need a sign-in. Visitors who are not signed in see the welcome page and the sign-in screens.
  const locked = configured && !user
  const authPage = AUTH_PATHS.includes(route.path)
  const publicHome = route.path === '/' || route.path === '/about'
  const demoRoute = route.path === '/demo'
  const legal = LEGAL_PATHS.includes(route.path) ? route.path.slice(1) as 'privacy' | 'terms' : null
  const mustSignIn = ready && locked && !authPage && !publicHome && !demoRoute && !legal
  useEffect(() => {
    if (!mustSignIn) return
    rememberReturn(route.path)
    navigate('/login')
  }, [mustSignIn, route.path])

  // Signed-in users have no use for the demo: send them to the tool.
  useEffect(() => { if (ready && !locked && demoRoute) navigate('/') }, [ready, locked, demoRoute])

  const page = route.path === '/login' ? <LoginPage />
    : route.path === '/signup' ? <SignupPage />
    : route.path === '/forgot-password' ? <ForgotPage />
    : route.path === '/reset-password' ? <ResetPage />
    : route.path === '/check-email' ? <CheckEmailPage route={route} />
    : route.path === '/account' ? <Account />
    : route.path === '/settings' ? <AiSettings />
    : route.path === '/clients' ? <Clients />
    : route.path === '/client' ? <ClientPage id={route.query.get('id') ?? ''} />
    : legal ? <Legal kind={legal} />
    : null
  const bg = <Suspense fallback={null}><Background3D dark={dark} /></Suspense>
  const about = route.path === '/about'
  const inApp = !page && !about

  // Checking the saved session: a calm blank screen, so the page does not flash the wrong thing.
  if (configured && !ready) return <div className="grid min-h-app place-items-center bg-surface" aria-busy="true"><span className="sr-only">Loading…</span><div className="skeleton h-3 w-40 rounded-full" /></div>

  // Sign-in and sign-up screens use the split-screen layout, with no sidebar.
  if (authPage) return <AuthLayout dark={dark} onTheme={toggleTheme} background={bg}>{page}</AuthLayout>

  // Not signed in: the public welcome page.
  if (locked) return (
    <div className="isolate min-h-app bg-surface text-ink">
      {bg}
      <a href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}
        className="sr-only z-[60] rounded-full bg-primary px-4 py-2 font-medium text-on-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a>
      <PublicBar dark={dark} onTheme={toggleTheme} home={publicHome} />
      <main id="main" tabIndex={-1} className="outline-none">{publicHome && <Landing publicMode />}{demoRoute && <Workspace active demo />}{legal && <Legal kind={legal} />}</main>
      <footer className="border-t border-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-8 text-[14px] text-muted"><span>BriefReady · A draft for your review, not a contract.</span><span className="flex flex-wrap gap-x-4 gap-y-1"><span>Your messages are processed in your browser.</span><LegalLinks /></span></div>
      </footer>
    </div>
  )

  return (
    <div className="isolate min-h-app bg-canvas text-ink lg:p-4">
      {bg}
      <a href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}
        className="sr-only z-[60] rounded-full bg-primary px-4 py-2 font-medium text-on-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a>

      <div className="mx-auto flex min-h-app max-w-[1760px] bg-surface lg:bg-surface/[.62] lg:backdrop-blur-[6px] lg:min-h-[calc(var(--screen)-2rem)] lg:rounded-[28px] lg:border lg:border-line">
        {/* Desktop sidebar */}
        {hidden && <div className="relative hidden w-0 print:hidden lg:block">
          <button ref={showBtn} type="button" onClick={() => setHide(false)} aria-label="Show sidebar" title="Show sidebar (Ctrl+\)"
            className="sticky top-4 z-30 ml-3 mt-4 grid size-11 cursor-pointer place-items-center rounded-[12px] border border-line bg-side text-muted shadow-sm hover:text-heading">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[18px]">
              <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /><path d="m13 10 2 2-2 2" />
            </svg>
          </button>
        </div>}
        {!hidden && <aside aria-label="Sidebar" className={`hidden shrink-0 glass-side border-r border-line transition-[width] duration-200 print:hidden lg:block lg:rounded-l-[28px] ${railed ? 'w-[76px]' : 'w-[272px]'}`}>
          <div className="sticky top-4 max-h-[calc(var(--screen)-2rem)] overflow-y-auto overflow-x-hidden" data-testid="sidebar-scroll">
            <Sidebar dark={dark} onTheme={toggleTheme} path={route.path} onNavigate={() => {}} collapsed={railed} onToggle={toggleRail} onHide={() => setHide(true)} />
          </div>
        </aside>}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface px-4 print:hidden lg:hidden">
            <a href="#/" className="flex items-center gap-2.5"><Logo className="size-8" /><span className="serif text-[20px] font-medium leading-none">BriefReady</span></a>
            <button ref={menuBtn} type="button" aria-label="Open menu" aria-expanded={drawer} aria-controls="mobile-drawer" onClick={() => setDrawer(true)}
              className="grid size-11 cursor-pointer place-items-center rounded-full text-heading"><IconMenu className="size-6" /></button>
          </header>

          <main id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">
            {/* The workspace stays mounted while other screens show, so a brief survives a trip to Settings or Sign in */}
            <Workspace active={inApp} />
            {about && <Landing />}
            {page}
          </main>
        </div>
      </div>

      {drawer && <div className="fixed inset-0 z-50 lg:hidden print:hidden" onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); closeDrawer() } }}>
        <button type="button" aria-label="Close menu" className="absolute inset-0 cursor-default bg-black/40" onClick={closeDrawer} />
        <div ref={drawerRef} id="mobile-drawer" role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 flex w-[300px] max-w-[88vw] flex-col overflow-y-auto bg-side">
          <button type="button" aria-label="Close menu" onClick={closeDrawer} className="absolute right-2 top-2 z-10 grid size-11 cursor-pointer place-items-center rounded-full text-muted hover:text-heading"><IconX className="size-5" /></button>
          <Sidebar dark={dark} onTheme={toggleTheme} path={route.path} onNavigate={() => setDrawer(false)} />
        </div>
      </div>}
    </div>
  )
}

export default function App() {
  return <AuthProvider><ToastProvider><Shell /></ToastProvider></AuthProvider>
}
