import { expect, test, type Page } from '@playwright/test'

// Clients screens against a small in-memory fake of the database. Nothing reaches a real one.
const APP = 'http://localhost:4174/'
const USER = { id: 'u1', email: 'tester@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} }

type Row = Record<string, any>
async function setup(page: Page, clients: Row[], briefs: Row[]) {
  const now = Math.floor(Date.now() / 1000)
  const session = { access_token: 'a.eyJzdWIiOiJ1MSJ9.b', token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user: USER }
  await page.addInitScript(s => localStorage.setItem('sb-fake-auth-token', s), JSON.stringify(session))
  const saved: Row[] = []
  await page.route('**/api/ai*', r => r.fulfill({ status: 200, json: { enabled: false, model: null, auto: [], providers: [] } }))
  await page.route('http://fake.supabase.test/**', async r => {
    const req = r.request(), u = new URL(req.url()), m = req.method()
    if (u.pathname.startsWith('/auth/v1/user')) return r.fulfill({ json: USER })
    if (u.pathname.startsWith('/auth')) return r.fulfill({ json: {} })
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    const eq = (k: string) => u.searchParams.get(k)?.replace('eq.', '')
    if (u.pathname.endsWith('/clients')) {
      if (m === 'DELETE') { const i = clients.findIndex(c => c.id === eq('id')); if (i >= 0) { const [g] = clients.splice(i, 1); briefs.filter(b => b.client_id === g.id).forEach(b => { b.client_id = null }) } return r.fulfill({ status: 204 }) }
      if (m === 'POST') {
        const row = JSON.parse(req.postData() ?? '{}')
        const i = clients.findIndex(c => c.id === row.id); if (i >= 0) clients[i] = { ...clients[i], ...row }; else clients.push({ email: null, phone: null, company: null, notes: null, created_at: new Date().toISOString(), id: `c${clients.length + 10}`, ...row })
        return r.fulfill({ status: 201, json: single ? clients.find(c => c.id === (row.id ?? `c${clients.length + 9}`)) : [row] })
      }
      const id = eq('id')
      const list = id ? clients.filter(c => c.id === id) : clients
      return single ? (list[0] ? r.fulfill({ json: list[0] }) : r.fulfill({ status: 406, json: { code: 'PGRST116', message: 'none' } })) : r.fulfill({ json: list })
    }
    if (u.pathname.endsWith('/briefs')) {
      if (m === 'POST' && single) { const row = { id: `b${briefs.length + 10}`, created_at: new Date().toISOString(), status: 'draft', client_id: null, ...JSON.parse(req.postData() ?? '{}') }; briefs.unshift(row); return r.fulfill({ status: 201, json: row }) }
      if (m === 'GET' && single) { const b = briefs.find(x => x.id === eq('id')); return b ? r.fulfill({ json: { brief: {}, ...b } }) : r.fulfill({ status: 406, json: { code: 'PGRST116', message: 'none' } }) }
      if (m === 'POST') { saved.push(JSON.parse(req.postData() ?? '{}')); return r.fulfill({ status: 201, json: [{ id: 'new' }] }) }
      if (m === 'PATCH') { const ids = (u.searchParams.get('id') ?? '').replace(/^in\.\(|\)$|^eq\./g, '').split(',').filter(Boolean); const body = JSON.parse(req.postData() ?? '{}'); briefs.filter(b => ids.includes(b.id)).forEach(b => Object.assign(b, body)); return r.fulfill({ status: 204 }) }
      const cid = eq('client_id')
      const sel = (b: Row) => { const { brief, ...rest } = b; return rest }
      return r.fulfill({ json: briefs.filter(b => !cid || b.client_id === cid).map(sel) })
    }
    return r.fulfill({ json: [] })
  })
  return saved
}

const mkClients = (): Row[] => [
  { id: 'c1', name: 'Asha Rao', company: 'Lotus Salon', email: null, phone: null, notes: null, created_at: '2026-11-01T00:00:00Z' },
  { id: 'c2', name: 'Ben Cole', company: null, email: 'ben@studio.in', phone: null, notes: null, created_at: '2026-11-02T00:00:00Z' },
  { id: 'c3', name: 'Chitra', company: null, email: null, phone: null, notes: null, created_at: '2026-11-03T00:00:00Z' },
]
const mkBriefs = (): Row[] => [
  { id: 'b1', title: 'Salon site', created_at: '2026-12-10T00:00:00Z', original_text: null, client_id: 'c1', status: 'sent' },
  { id: 'b2', title: 'Logo', created_at: '2026-12-01T00:00:00Z', original_text: null, client_id: 'c2', status: 'approved' },
  { id: 'b3', title: 'Menu', created_at: '2026-12-05T00:00:00Z', original_text: null, client_id: 'c1', status: 'draft' },
]

test('client rows show a summary, search and sort work', async ({ page }) => {
  await setup(page, mkClients(), mkBriefs())
  await page.goto(APP + '#/clients')
  const rows = page.locator('section[aria-label="Your clients"] li:has(a[href^="#/client?id="])')
  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText('Asha Rao')
  await expect(rows.first()).toContainText('2 briefs · latest Sent · 2 not approved yet')
  await expect(rows.nth(1)).toContainText('Ben Cole')
  await expect(rows.nth(1)).toContainText('all approved')
  await expect(rows.nth(2)).toContainText('No briefs yet')
  await page.getByRole('combobox', { name: 'Sort clients' }).click()
  await page.getByRole('option', { name: 'Name A–Z' }).click()
  await expect(rows.nth(1)).toContainText('Ben Cole')
  await page.getByLabel('Search clients').fill('studio')
  await expect(rows).toHaveCount(1)
  await page.getByLabel('Search clients').fill('nobody')
  await expect(page.getByText('No client matches')).toBeVisible()
  await expect(page.getByText('never sent to AI')).toBeVisible()
})

test('New brief on a client page starts a brief saved under that client', async ({ page }) => {
  const saved = await setup(page, mkClients(), mkBriefs())
  await page.goto(APP + '#/client?id=c1')
  await page.getByRole('button', { name: 'New brief' }).click()
  await expect(page.getByTestId('new-for-client')).toContainText('Asha Rao')
  await page.fill('#request', 'Hi, I need a 5 page website for my bakery by March 10. Budget is 40000 rupees.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Save/ }).first().click()
  await expect(page.locator('#save-client')).toContainText('Asha Rao')
  await page.locator('#save-title').press('Enter')
  await expect.poll(() => saved.length).toBe(1)
  expect(saved[0].client_id).toBe('c1')
})

test('Deleting a client can be undone, and their briefs come back', async ({ page }) => {
  const clients = mkClients(), briefs = mkBriefs()
  await setup(page, clients, briefs)
  await page.goto(APP + '#/client?id=c1')
  await page.getByRole('button', { name: 'Delete Asha Rao' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Clients' })).toBeVisible()
  await expect(page.locator('a[href^="#/client?id="]')).toHaveCount(2)
  expect(briefs.filter(b => b.client_id === 'c1')).toHaveLength(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: 'Asha Rao' })).toBeVisible()
  await expect(page.getByText('Salon site')).toBeVisible()
  expect(briefs.filter(b => b.client_id === 'c1')).toHaveLength(2)
})

test('My briefs: status filter combines with search, and shows friendly empty states', async ({ page }) => {
  await setup(page, mkClients(), mkBriefs())
  await page.goto(APP + '#/account')
  const rows = page.locator('section[aria-label="Saved briefs"] ul.divide-y > li')
  await expect(rows).toHaveCount(3)
  await page.getByRole('combobox', { name: 'Filter by status' }).click()
  await page.getByRole('option', { name: 'Sent' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Salon site')
  await page.getByLabel('Search briefs').fill('logo')
  await expect(page.getByText('No briefs match “logo” with status Sent')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search and filter' }).click()
  await expect(rows).toHaveCount(3)
})

test('My briefs: empty account invites pasting a client message', async ({ page }) => {
  await setup(page, [], [])
  await page.goto(APP + '#/account')
  await expect(page.getByText('No briefs yet. Paste a client message to start.')).toBeVisible()
  await page.getByRole('button', { name: 'Paste a client message' }).click()
  await expect(page).toHaveURL(/#\/app/)
})

test('Duplicate adds one copy, keeps the client, and ignores a double click', async ({ page }) => {
  const briefs = mkBriefs()
  await setup(page, mkClients(), briefs)
  await page.goto(APP + '#/account')
  const btn = page.getByRole('button', { name: 'Duplicate Salon site' })
  await btn.dblclick()
  await expect(page.getByText('Copied as “Salon site (copy)”').first()).toBeVisible()
  expect(briefs.filter(b => b.title === 'Salon site (copy)')).toHaveLength(1)
  expect(briefs.find(b => b.title === 'Salon site (copy)')?.client_id).toBe('c1')
  await expect(page.locator('section[aria-label="Saved briefs"] ul.divide-y > li').first()).toContainText('Salon site (copy)')
})

test('Client page can duplicate a brief', async ({ page }) => {
  const briefs = mkBriefs()
  await setup(page, mkClients(), briefs)
  await page.goto(APP + '#/client?id=c1')
  await page.getByRole('button', { name: 'Duplicate Menu' }).click()
  await expect(page.getByText('Menu (copy)').first()).toBeVisible()
  expect(briefs.find(b => b.title === 'Menu (copy)')?.client_id).toBe('c1')
})

test('a saved brief opens with a title, Back to My briefs and Update, not a second Save', async ({ page }) => {
  const briefs: Row[] = []
  const saved = await setup(page, mkClients(), briefs)
  await page.goto(APP)
  await page.fill('#request', 'Hi, I need a 5 page website for my bakery by March 10. Budget is 40000 rupees.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: 'Save to my account' }).click()
  await page.locator('#save-title').fill('Bakery site')
  await page.locator('#save-title').press('Enter')
  await expect(page.getByTestId('save-bar')).toContainText('Saved just now')
  briefs.push({ id: 'b9', created_at: new Date().toISOString(), status: 'draft', client_id: null, ...saved[0] })
  await page.goto(APP + '#/account')
  await page.getByRole('button', { name: 'Open Bakery site' }).click()
  const bar = page.getByTestId('saved-brief-bar')
  await expect(bar).toContainText('Bakery site')
  await expect(bar.getByRole('link', { name: /Back to My briefs/ })).toBeVisible()
  await expect(page.getByTestId('save-bar')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save to my account' })).toHaveCount(0)
  await bar.getByRole('button', { name: 'Update saved brief' }).click()
  await expect(bar).toContainText('Saved just now')
  expect(briefs).toHaveLength(1)
  await page.screenshot({ path: '/tmp/after-saved-brief.png' })
})
