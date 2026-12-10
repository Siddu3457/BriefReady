import { useEffect, useState } from 'react'
import Workspace from './Workspace'
import TopBar from './components/TopBar'
import HowItWorks from './components/HowItWorks'
import Account from './pages/Account'
import { CheckEmailPage, ForgotPage, LoginPage, ResetPage, SignupPage } from './pages/AuthPages'
import { AuthProvider } from './lib/auth'
import { useRoute } from './lib/router'
import { ToastProvider } from './lib/toast'

const THEME_KEY = 'briefready-theme'

// Light or dark: the user's saved choice if there is one, otherwise the computer's setting.
function initialDark(): boolean {
  try { const saved = localStorage.getItem(THEME_KEY); if (saved) return saved === 'dark' } catch { /* storage blocked */ }
  return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
}

function Shell() {
  const route = useRoute()
  const [dark, setDark] = useState(initialDark)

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

  const page = route.path === '/login' ? <LoginPage />
    : route.path === '/signup' ? <SignupPage />
    : route.path === '/forgot-password' ? <ForgotPage />
    : route.path === '/reset-password' ? <ResetPage />
    : route.path === '/check-email' ? <CheckEmailPage route={route} />
    : route.path === '/account' ? <Account />
    : null
  const home = !page

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus() }}
        className="sr-only z-50 rounded-lg bg-ink px-4 py-2 font-semibold text-paper focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a>
      <TopBar dark={dark} onTheme={toggleTheme} onHome={() => window.scrollTo(0, 0)} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* The workspace stays mounted while other screens show, so a brief survives a trip to Sign in */}
        <Workspace active={home} />
        {page}
      </main>
      <footer className={`wrap flex flex-wrap items-center justify-between gap-2 py-6 text-sm text-muted print:hidden ${home ? 'max-sm:pb-28' : ''}`}>
        <span>Draft for your review, not a contract.</span>
        <HowItWorks />
      </footer>
    </div>
  )
}

export default function App() {
  return <AuthProvider><ToastProvider><Shell /></ToastProvider></AuthProvider>
}
