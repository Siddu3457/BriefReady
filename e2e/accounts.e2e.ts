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
  await expect(page.getByText('No saved briefs yet.')).toHaveCount(0)
  mode = 'ok'
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('No saved briefs yet.')).toBeVisible()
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
