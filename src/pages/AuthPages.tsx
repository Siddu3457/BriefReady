import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Arrow, ArrowButton } from '../components/Arrow'
import { IconEye, IconEyeOff, IconGoogle, IconMail, IconMissing, IconTick } from '../components/Icons'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../lib/demoAccount'
import { useAuth, sendMagicLink, sendPasswordReset, signInWithGoogle, signInWithPassword, signUp, updatePassword } from '../lib/auth'
import { navigate, takeAuthNotice, takeReturn, type Route } from '../lib/router'
import { stashWork } from '../lib/snapshot'
import { googleEnabled } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { authMessage, emailProblem, MIN_PASSWORD, passwordProblem } from '../lib/validate'

// The form column of the split-screen layout (see components/AuthLayout). Only guest mode (no accounts set up) offers a way around sign-in.
function AuthCard({ title, sub, children, guest = false }: { title: string; sub?: string; children: ReactNode; guest?: boolean }) {
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => { h.current?.focus() }, [title])
  return (
    <div className="w-full max-w-[420px]">
      {guest && <a href="#/" className="group mb-6 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-heading hover:underline hover:underline-offset-4">Continue as guest<Arrow /></a>}
      <h1 ref={h} tabIndex={-1} className="text-[40px] outline-none sm:text-[44px]">{title}</h1>
      {sub && <p className="mt-2 text-[17px] text-muted">{sub}</p>}
      <div className="mt-8">{children}</div>
    </div>
  )
}

function NotSetUp() {
  return (
    <AuthCard guest title="Accounts are not set up yet" sub="Everything works without an account. Your work stays in this browser.">
      <ArrowButton variant="primary" className="w-full" onClick={() => navigate('/')}>Continue as guest</ArrowButton>
      <p className="mt-6 border-t border-line pt-4 text-[14px] text-muted">For the site owner: add <code className="text-ink">VITE_SUPABASE_URL</code> and <code className="text-ink">VITE_SUPABASE_ANON_KEY</code> (in <code className="text-ink">.env.local</code>, or in Netlify’s environment variables), then rebuild. See the README.</p>
    </AuthCard>
  )
}

function FieldError({ id, text }: { id: string; text: string | null }) {
  return text ? <p id={id} className="mt-1.5 flex items-start gap-1.5 text-[14px] font-medium text-error"><IconMissing className="mt-0.5 size-4 shrink-0" />{text}</p> : null
}

function FormError({ text }: { text: string }) {
  return text ? <p role="alert" className="mb-4 flex items-start gap-2 rounded-[16px] border border-error bg-surface p-3 text-[15px] font-medium text-error"><IconMissing className="mt-0.5 size-5 shrink-0" />{text}</p> : null
}

function EmailField({ value, onChange, error, onBlur }: { value: string; onChange: (v: string) => void; error: string | null; onBlur: () => void }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="font-medium">Email</label>
      <input id={id} type="email" autoComplete="email" inputMode="email" className="field mt-1.5" value={value} onChange={e => onChange(e.target.value)} onBlur={onBlur}
        aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
      <FieldError id={`${id}-err`} text={error} />
    </div>
  )
}

function PasswordField({ value, onChange, error, onBlur, label = 'Password', autoComplete, rules = false }:
  { value: string; onChange: (v: string) => void; error: string | null; onBlur: () => void; label?: string; autoComplete: string; rules?: boolean }) {
  const id = useId()
  const [show, setShow] = useState(false)
  const long = value.length >= MIN_PASSWORD
  return (
    <div>
      <label htmlFor={id} className="font-medium">{label}</label>
      <div className="relative mt-1.5">
        <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} className="field pr-14" value={value} onChange={e => onChange(e.target.value)} onBlur={onBlur}
          aria-invalid={!!error} aria-describedby={[rules ? `${id}-rules` : '', error ? `${id}-err` : ''].join(' ').trim() || undefined} />
        <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
          className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-[10px] text-muted hover:text-ink">
          {show ? <IconEyeOff className="size-5" /> : <IconEye className="size-5" />}
        </button>
      </div>
      {rules && <p id={`${id}-rules`} className={`mt-1.5 flex items-center gap-1.5 text-[14px] ${long ? 'text-heading' : 'text-muted'}`}>
        {long ? <IconTick className="size-4" /> : <span aria-hidden="true" className="inline-block size-3.5 rounded-full border-2 border-current" />}
        At least {MIN_PASSWORD} characters{long ? ' ✓ done' : ''}
      </p>}
      <FieldError id={`${id}-err`} text={error} />
    </div>
  )
}

// Shown only when Google is switched on in Supabase. Until that is known, or if it is off, nothing is shown,
// so the email form never jumps around and nobody lands on a Supabase error page.
function GoogleSignIn({ onError }: { onError: (t: string) => void }) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { let alive = true; googleEnabled().then(v => alive && setOn(v)); return () => { alive = false } }, [])
  if (!on) return null
  async function go() {
    setBusy(true); onError('')
    stashWork() // the page is about to leave for Google: keep the current brief for this tab
    try { await signInWithGoogle(peekReturn()) } catch (e) { setBusy(false); onError(authMessage(e)) }
  }
  return (
    <>
      <button type="button" className="btn group min-h-12 w-full text-base" onClick={go} disabled={busy} aria-busy={busy}>
        <IconGoogle />{busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <div className="my-6 flex items-center gap-3 text-sm text-muted" role="separator"><span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" /></div>
    </>
  )
}
const peekReturn = () => { try { return sessionStorage.getItem('briefready-after-auth') || '/' } catch { return '/' } }

let lastEmail = ''

// Shown under the sign-in and sign-up forms, so the policy is one click away before an account is made.
function Agree({ action }: { action: string }) {
  return <p className="mt-6 text-center text-[13px] text-muted">By {action}, you agree to the <a href="#/terms" className="link">Terms</a> and <a href="#/privacy" className="link">Privacy Policy</a>.</p>
}

export function LoginPage() {
  const { configured, user } = useAuth()
  const notify = useToast()
  const [email, setEmail] = useState(lastEmail)
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({ email: false, password: false })
  const [busy, setBusy] = useState<'' | 'password' | 'magic'>('')
  const [error, setError] = useState(takeAuthNotice)
  useEffect(() => { if (user) navigate(takeReturn()) }, [user])
  if (!configured) return <NotSetUp />
  const eErr = touched.email ? emailProblem(email) : null
  const pErr = touched.password && !password ? 'Enter your password.' : null

  async function submit(e: FormEvent) {
    e.preventDefault(); setTouched({ email: true, password: true }); setError('')
    if (emailProblem(email) || !password) return
    setBusy('password')
    try { await signInWithPassword(email, password); notify('Signed in'); navigate(takeReturn()) } catch (err) { setError(authMessage(err)) } finally { setBusy('') }
  }
  async function magic() {
    setTouched(t => ({ ...t, email: true })); setError('')
    if (emailProblem(email)) return
    setBusy('magic'); lastEmail = email.trim()
    try { await sendMagicLink(email); navigate('/check-email?for=magic') } catch (err) { setError(authMessage(err)) } finally { setBusy('') }
  }

  return (
    <AuthCard title="Sign in" sub="Welcome back. Sign in to use BriefReady and open your saved briefs.">
      <FormError text={error} />
      <div className="mb-4 rounded-[12px] border border-line bg-raised p-3.5 text-[14px]" data-testid="demo-login">
        <p className="font-semibold text-heading">Just want to look around? Use the demo login</p>
        <p className="mt-1 text-muted">Email: <code className="select-all font-mono">{DEMO_EMAIL}</code></p>
        <p className="text-muted">Password: <code className="select-all font-mono">{DEMO_PASSWORD}</code></p>
        <button type="button" className="btn mt-2.5 w-full" onClick={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); setError(''); setTouched({ email: false, password: false }) }}>Use demo login</button>
      </div>
      <GoogleSignIn onError={setError} />
      <form noValidate onSubmit={submit} className="space-y-4">
        <EmailField value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched(t => ({ ...t, email: true }))} />
        <PasswordField value={password} onChange={setPassword} error={pErr} onBlur={() => setTouched(t => ({ ...t, password: !!email }))} autoComplete="current-password" />
        <div className="flex justify-end"><a href="#/forgot-password" className="link text-[14px]">Forgot password?</a></div>
        <button type="submit" className="btn btn-primary group min-h-12 w-full text-base" disabled={!!busy}>{busy === 'password' ? 'Signing in…' : <>Sign in<Arrow /></>}</button>
        <button type="button" className="btn w-full" onClick={magic} disabled={!!busy}><IconMail className="size-4" />{busy === 'magic' ? 'Sending link…' : 'Email me a sign-in link instead'}</button>
      </form>
      <Agree action="signing in" />
    </AuthCard>
  )
}

export function SignupPage() {
  const { configured, user } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState({ email: false, password: false })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { if (user) navigate(takeReturn()) }, [user])
  if (!configured) return <NotSetUp />
  const eErr = touched.email ? emailProblem(email) : null
  const pErr = touched.password ? passwordProblem(password) : null

  async function submit(e: FormEvent) {
    e.preventDefault(); setTouched({ email: true, password: true }); setError('')
    if (emailProblem(email) || passwordProblem(password)) return
    setBusy(true)
    try {
      const data = await signUp(email, password)
      lastEmail = email.trim()
      if (data.session) navigate(takeReturn()); else navigate('/check-email?for=signup')
    } catch (err) { setError(authMessage(err)) } finally { setBusy(false) }
  }

  return (
    <AuthCard title="Create your account" sub="Free to start. Turn client messages into clear briefs.">
      <FormError text={error} />
      <GoogleSignIn onError={setError} />
      <form noValidate onSubmit={submit} className="space-y-4">
        <EmailField value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched(t => ({ ...t, email: true }))} />
        <PasswordField rules value={password} onChange={setPassword} error={pErr} onBlur={() => setTouched(t => ({ ...t, password: !!password }))} autoComplete="new-password" />
        <button type="submit" className="btn btn-primary group min-h-12 w-full text-base" disabled={busy}>{busy ? 'Creating account…' : <>Create account<Arrow /></>}</button>
        <p className="text-[14px] text-muted">If we need to confirm your email, we’ll send you a link. Open it and you’re signed in.</p>
      </form>
      <Agree action="creating an account" />
    </AuthCard>
  )
}

export function ForgotPage() {
  const { configured } = useAuth()
  const [email, setEmail] = useState(lastEmail)
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!configured) return <NotSetUp />
  const eErr = touched ? emailProblem(email) : null
  async function submit(e: FormEvent) {
    e.preventDefault(); setTouched(true); setError('')
    if (emailProblem(email)) return
    setBusy(true); lastEmail = email.trim()
    try { await sendPasswordReset(email); navigate('/check-email?for=reset') } catch (err) { setError(authMessage(err)) } finally { setBusy(false) }
  }
  return (
    <AuthCard title="Reset your password" sub="We’ll email you a link to choose a new one.">
      <FormError text={error} />
      <form noValidate onSubmit={submit} className="space-y-4">
        <EmailField value={email} onChange={setEmail} error={eErr} onBlur={() => setTouched(true)} />
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
      </form>
      <p className="mt-6 text-center text-[15px]"><a href="#/login" className="link">Back to sign in</a></p>
    </AuthCard>
  )
}

// Reached from the reset email: Supabase signs the user in for recovery, then they choose a new password.
export function ResetPage() {
  const { configured, ready, user } = useAuth()
  const notify = useToast()
  const [password, setPassword] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!configured) return <NotSetUp />
  if (!ready) return <AuthCard title="Checking your link…"><div className="skeleton h-11 rounded-[16px]" /></AuthCard>
  if (!user) return (
    <AuthCard title="This link has expired" sub="Reset links work once and only for a short time.">
      <ArrowButton variant="primary" className="w-full" onClick={() => navigate('/forgot-password')}>Send a new link</ArrowButton>
    </AuthCard>
  )
  const pErr = touched ? passwordProblem(password) : null
  async function submit(e: FormEvent) {
    e.preventDefault(); setTouched(true); setError('')
    if (passwordProblem(password)) return
    setBusy(true)
    try { await updatePassword(password); notify('Password changed'); navigate('/account') } catch (err) { setError(authMessage(err)) } finally { setBusy(false) }
  }
  return (
    <AuthCard title="Choose a new password">
      <FormError text={error} />
      <form noValidate onSubmit={submit} className="space-y-4">
        <PasswordField rules label="New password" value={password} onChange={setPassword} error={pErr} onBlur={() => setTouched(!!password)} autoComplete="new-password" />
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
      </form>
    </AuthCard>
  )
}

export function CheckEmailPage({ route }: { route: Route }) {
  const kind = route.query.get('for')
  const to = lastEmail ? <b className="font-semibold text-ink">{lastEmail}</b> : 'your inbox'
  const text = kind === 'signup' ? <>We sent a confirmation link to {to}. Open it to finish creating your account.</>
    : kind === 'reset' ? <>If an account exists for {to}, a reset link is on its way. Open it on this device.</>
    : <>We sent a sign-in link to {to}. Open it in this browser to sign in.</>
  return (
    <AuthCard title="Check your email">
      <p className="text-muted">{text}</p>
      <p className="mt-3 text-[15px] text-muted">Nothing there? Check your spam or promotions folder, or wait a minute and try again.</p>
      <div className="mt-6 flex flex-col gap-2">
        <ArrowButton variant="primary" onClick={() => navigate('/')}>Back to BriefReady</ArrowButton>
        <a href={kind === 'signup' ? '#/signup' : '#/login'} className="btn btn-ghost">Use a different email</a>
      </div>
    </AuthCard>
  )
}
