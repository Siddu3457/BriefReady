import { expect, test, type Page } from '@playwright/test'

// Signed-in screens with a database that fails. The app on port 4174 points at a fake Supabase address,
// and every request to it is answered here. Nothing reaches a real database.
const APP = 'http://localhost:4174/'
const USER = { id: 'u1', email: 'tester@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }

type Mode = 'ok' | 'error' | 'offline' | 'hang'
async function signedIn(page: Page, mode: () => Mode, onInsert?: () => void) {
  const now = Math.floor(Date.now() / 1000)
  const session = { access_token: 'a.eyJzdWIiOiJ1MSJ9.b', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user: USER }
  await page.addInitScript(s => localStorage.setItem('sb-fake-auth-token', s), JSON.stringify(session))
  const rows: Record<string, unknown>[] = []
  await page.route('**/api/ai*', r => r.fulfill({ status: 200, json: { enabled: false, model: null, auto: [], providers: [] } }))
  await page.route('http://fake.supabase.test/**', async r => {
    const u = new URL(r.request().url())
    if (u.pathname.startsWith('/auth/v1/user')) return r.fulfill({ json: USER })
    if (u.pathname.startsWith('/auth')) return r.fulfill({ json: {} })
    const m = mode()
    if (m === 'offline') return r.abort()
    if (m === 'hang') return
    if (m === 'error') return r.fulfill({ status: 500, json: { code: 'XX000', message: 'internal error' } })
    if (r.request().method() === 'POST') {
      onInsert?.()
      await new Promise(res => setTimeout(res, 400))
      const row = { id: `b${rows.length + 1}`, created_at: new Date().toISOString(), ...JSON.parse(r.request().postData() ?? '{}') }
      // Like the real check constraint in docs/supabase.sql.
      if (typeof row.original_text === 'string' && [...row.original_text].length > 3000) return r.fulfill({ status: 400, json: { code: '23514', message: 'new row for relation "briefs" violates check constraint "briefs_original_text_check"' } })
      rows.push(row)
      return r.fulfill({ status: 201, json: [row] })
    }
    return r.fulfill({ json: u.pathname.endsWith('/briefs') ? rows : [] })
  })
}

test('saving twice quickly saves one brief', async ({ page }) => {
  let inserts = 0
  await signedIn(page, () => 'ok', () => inserts++)
  await page.goto(APP)
  await page.fill('#request', 'Hi, I need a 5 page website for my bakery by March 10. Budget is 40000 rupees.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Save/ }).first().click()
  await page.locator('#save-title').press('Enter')
  await page.locator('#save-title').press('Enter').catch(() => {})
  await expect(page.getByText('Saved to My briefs')).toBeVisible()
  expect(inserts).toBe(1)
})

test('My briefs that fail to load show the error and Try again, not an empty list', async ({ page }) => {
  let mode: Mode = 'error'
  await signedIn(page, () => mode)
  await page.goto(APP + '#/account')
  await expect(page.getByRole('alert')).toContainText('Could not load your briefs')
  await expect(page.getByText('No briefs yet. Paste a client message to start.')).toHaveCount(0)
  mode = 'ok'
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('No briefs yet. Paste a client message to start.')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('Clients that fail to load show Try again', async ({ page }) => {
  await signedIn(page, () => 'error')
  await page.goto(APP + '#/clients')
  await expect(page.getByRole('alert')).toContainText('Could not load your clients')
  await expect(page.getByText('No clients yet.')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('a database that never answers ends with a message, not a spinner for ever', async ({ page }) => {
  test.setTimeout(60_000)
  await signedIn(page, () => 'hang')
  await page.goto(APP + '#/account')
  await expect(page.getByRole('alert')).toContainText('took too long', { timeout: 40_000 })
})

test('a long conversation saves with its original text cut to 3,000 characters, not refused', async ({ page }) => {
  let inserts = 0
  await signedIn(page, () => 'ok', () => inserts++)
  await page.goto(APP)
  const chat = Array.from({ length: 80 }, (_, i) => `[12/03/2026, 10:${String(i % 60).padStart(2, '0')}] Priya: we want a website with a menu page and an order form, message ${i}`).join('\n')
  await page.fill('#request', chat)
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Save/ }).first().click()
  await page.getByLabel('Also save the original request text').check()
  await expect(page.getByText('The first 3,000 will be saved with the brief.')).toBeVisible()
  await page.locator('#save-title').press('Enter')
  await expect(page.locator('#status').first()).toContainText('only the first 3,000 characters were kept')
  expect(inserts).toBe(1)
})

test('the sidebar never needs a sideways scrollbar, signed in, at common desktop widths', async ({ page }) => {
  await signedIn(page, () => 'ok')
  for (const width of [1024, 1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(APP)
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    const box = page.getByTestId('sidebar-scroll')
    const { sw, cw } = await box.evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth }))
    expect(sw, `sidebar at ${width}px`).toBeLessThanOrEqual(cw)
  }
})

async function toBrief(page: Page) {
  await page.goto(APP)
  await page.fill('#request', 'Hi, I need a 5 page website for my bakery by March 10. Budget is 40000 rupees.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
}

test('Brief screen: signed in sees a clear Save button at the top, then Saved just now', async ({ page }) => {
  await signedIn(page, () => 'ok')
  await toBrief(page)
  const bar = page.getByTestId('save-bar').first()
  await expect(bar).toBeVisible()
  await expect(bar.getByRole('button', { name: 'Save to my account' })).toBeVisible()
  await bar.getByRole('button', { name: 'Save to my account' }).click()
  await page.locator('#save-title').press('Enter')
  await expect(page.getByTestId('save-bar').first()).toContainText('Saved just now')
  await expect(page.getByTestId('save-bar').first().getByRole('link', { name: /My briefs/ })).toBeVisible()
})

test('Brief screen: a guest (demo) sees Sign in to save, and the link goes to sign in', async ({ page }) => {
  await page.route('http://fake.supabase.test/**', r => r.fulfill({ json: {} }))
  await page.goto(APP + '#/demo')
  await page.getByRole('button', { name: /Build my brief/ }).click()
  const bar = page.getByTestId('save-bar').first()
  await expect(bar).toContainText('Sign in to save this brief')
  await expect(bar.getByRole('button', { name: 'Save to my account' })).toHaveCount(0)
  await bar.getByRole('link', { name: /Sign in to save/ }).click()
  await expect(page).toHaveURL(/#\/login/)
})
