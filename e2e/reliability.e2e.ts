import { expect, test, type Page } from '@playwright/test'

// The main journey, plus what a judge will try: bad input, refresh, double clicks, failing servers.
// Guest mode (no accounts) on port 4173. AI calls are answered by the test, never by a real provider.
const GUEST = 'http://localhost:4173/'
const REQUEST = 'Hi, I need a 5 page website for my bakery by March 10. Budget is 40000 rupees.'
const REPLY = 'We need a contact form and an online menu. Content: we will send all the text and photos. Two rounds of revisions. I approve it myself.'

const h1 = (p: Page) => p.locator('h1').first()
const status = (p: Page) => p.locator('#status').first()

async function aiOn(p: Page, answer: (body: Record<string, unknown>) => { status: number; json?: unknown; body?: string } | null) {
  await p.route('**/api/ai*', async r => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { enabled: true, model: 'gemini:gemini-3.5-flash-lite', auto: ['gemini:gemini-3.5-flash-lite'], providers: [] } })
    const a = answer(JSON.parse(r.request().postData() ?? '{}'))
    if (!a) return r.abort()
    return a.body ? r.fulfill({ status: a.status, contentType: 'text/html', body: a.body }) : r.fulfill({ status: a.status, json: a.json })
  })
}
async function check(p: Page, text = REQUEST) {
  await p.goto(GUEST)
  await p.fill('#request', text)
  await p.getByRole('button', { name: 'Check this request' }).click()
}

test('main journey: paste, review, brief, ask, update', async ({ page }) => {
  await check(page)
  await expect(h1(page)).toContainText('still need an answer')
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await expect(h1(page)).toHaveText('Your project brief')
  await page.getByRole('button', { name: /Get my questions/ }).click()
  await expect(h1(page)).toHaveText('Questions to send')
  await page.getByRole('button', { name: /Paste the client/ }).click()
  await page.fill('#reply', REPLY)
  await page.getByRole('button', { name: 'Update my brief' }).click()
  await expect(status(page)).toHaveText('')
  await expect(page.getByRole('button', { name: 'See the updated brief' })).toBeVisible()
})

test('empty and wordless input are refused with a message', async ({ page }) => {
  await page.goto(GUEST)
  await expect(page.getByRole('button', { name: 'Check this request' })).toBeDisabled()
  await page.fill('#request', '!!!! #### 1234 ????')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await expect(status(page)).toContainText('no words in it')
  await expect(h1(page)).toContainText('what’s the client')
})

test('text with nothing to find says so on Review', async ({ page }) => {
  await check(page, 'asdf qwerty')
  await expect(status(page)).toContainText('Nothing in this text matched a project detail')
})

test('Devanagari text is checked', async ({ page }) => {
  await check(page, 'नमस्ते मुझे एक वेबसाइट चाहिए अगले हफ्ते तक, बजट 20000 रुपये')
  await expect(h1(page)).toContainText('still need an answer')
})

test('a refresh keeps the work and the step', async ({ page }) => {
  await check(page)
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await expect(h1(page)).toHaveText('Your project brief')
  await page.reload()
  await expect(h1(page)).toHaveText('Your project brief')
  await page.getByRole('button', { name: /Get my questions/ }).click()
  await expect(h1(page)).toHaveText('Questions to send')
})

test('a refresh on the paste screen keeps what was typed', async ({ page }) => {
  await page.goto(GUEST)
  await page.fill('#request', 'half typed request')
  await page.waitForTimeout(100)
  await page.reload()
  await expect(page.locator('#request')).toHaveValue('half typed request')
})

test('a double click on Next or Back moves one step, not two', async ({ page }) => {
  await check(page)
  await page.getByRole('button', { name: /Build my brief/ }).dblclick()
  await expect(h1(page)).toHaveText('Your project brief')
  await page.getByRole('button', { name: 'Back' }).dblclick()
  await expect(h1(page)).toContainText('still need an answer')
})

test('the same reply twice keeps the list of changes', async ({ page }) => {
  await check(page)
  for (const n of [/Build my brief/, /Get my questions/, /Paste the client/]) { await page.getByRole('button', { name: n }).click(); await page.waitForTimeout(500) }
  await page.fill('#reply', REPLY)
  await page.getByRole('button', { name: 'Update my brief' }).dblclick()
  await expect(status(page)).toContainText('already in your brief')
  await expect(page.getByRole('button', { name: 'See the updated brief' })).toBeVisible()
})

test('a file that is not a chat is refused; an empty one too', async ({ page }) => {
  await page.goto(GUEST)
  await page.setInputFiles('input[type=file]', { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 1, 2, 3, 255, 254, 0, 0, 9]) })
  await expect(status(page)).toContainText('is not a chat or email text file')
  await expect(page.locator('#request')).toHaveValue('')
  await page.setInputFiles('input[type=file]', { name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.from('') })
  await expect(status(page)).toContainText('That file is empty')
})

test('a long chat upload is cut to the limit and says so', async ({ page }) => {
  await page.goto(GUEST)
  const chat = '[12/03/2026, 10:00] Priya: I need a website for my bakery with a menu page\n'.repeat(250)
  await page.setInputFiles('input[type=file]', { name: 'chat.txt', mimeType: 'text/plain', buffer: Buffer.from(chat) })
  await expect(status(page)).toContainText('Only the first 12,000 characters were kept')
  await expect(page.locator('#request')).toHaveValue(chat.slice(0, 12000))
})

test('AI errors show a clear message, keep the rules result, and offer Try again', async ({ page }) => {
  let reply: { status: number; json?: unknown; body?: string } | null = { status: 429, json: { error: 'You have used AI assist 30 times in the last hour. Try again in 12 minutes.' } }
  await aiOn(page, () => reply)
  await check(page)
  const ai = page.locator('section[aria-labelledby=ai-review-title]')
  await page.getByRole('button', { name: 'Get AI second opinion' }).click()
  await expect(ai).toContainText('30 times in the last hour')
  await expect(h1(page)).toContainText('still need an answer')
  reply = { status: 504, body: '<html>Gateway timeout</html>' }
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(ai).toContainText('took too long')
  reply = null
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(ai).toContainText('Could not reach the AI service')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeEnabled()
})

test('the AI second opinion is one button and a short list to accept, asked once per message', async ({ page }) => {
  const sent: Record<string, unknown>[] = []
  await aiOn(page, b => { sent.push(b); return { status: 200, json: { left: 29, runs: [{ model: 'gemini:x', ok: true, result: { findings: [
    { key: 'features', label: 'confirmed', quote: 'online menu', note: 'A concrete feature.' },
    { key: 'revisions', label: 'missing', quote: '', options: ['2 rounds included', '3 rounds included'], ask: 'How many rounds of changes would you like included?' },
  ] } }] } } })
  await check(page, 'Hi, I need a 5 page website for my bakery with an online menu by March 10. Budget is 40000 rupees.')
  const ai = page.locator('section[aria-labelledby=ai-review-title]')
  await expect(page.getByTestId('ai-purpose')).toHaveText('Find what the rules missed.')
  await expect(ai).toContainText('Personal info hidden')
  // Nothing is sent until the button is pressed; what would be sent can be checked first.
  await ai.getByText('See what’s sent').click()
  await expect(ai.getByRole('region', { name: 'What the AI will see' })).toContainText('[amount 1]')
  expect(sent).toHaveLength(0)
  // In its own column to the right of the rules' results on a wide screen, so the two are not confused.
  const aiBox = (await ai.boundingBox())!, origBox = (await page.locator('#orig-title').boundingBox())!
  expect(aiBox.x).toBeGreaterThan(origBox.x + origBox.width)
  await page.getByRole('button', { name: 'Get AI second opinion' }).click()
  const rows = page.getByTestId('ai-row')
  await expect(rows.first()).toContainText('Features Found “online menu”')
  await expect(ai).toContainText('Revisions Idea “2 rounds included”')
  // The whole suggestion text is shown, never cut with an ellipsis, and Accept stays in view.
  for (const row of await rows.all()) {
    const txt = row.getByTestId('ai-row-text')
    expect(await txt.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await expect(row.getByRole('button', { name: /^Accept/ })).toBeVisible()
  }
  // Only the decisions the rules left open are sent, never the confirmed ones.
  expect(sent[0].keys).not.toContain('deliverable')
  // Same message: the button is gone, so there is no second call.
  await expect(page.getByRole('button', { name: 'Get AI second opinion' })).toHaveCount(0)
  // Accept and Dismiss keep the row in place with an Undo, so a slip can be taken back.
  const features = rows.filter({ hasText: 'Features' }), revisions = rows.filter({ hasText: 'Revisions' })
  await page.getByRole('button', { name: 'Accept Features' }).click()
  await expect(features).toHaveAttribute('data-state', 'accepted')
  await expect(page.locator('#finding-features')).toContainText('Accepted from AI')
  await page.getByRole('button', { name: 'Undo accept for Features' }).click()
  await expect(features).toHaveAttribute('data-state', 'open')
  await expect(page.locator('#finding-features')).not.toContainText('Accepted from AI')
  await page.getByRole('button', { name: 'Dismiss Revisions' }).click()
  await expect(revisions).toContainText('Dismissed')
  await page.getByRole('button', { name: 'Undo dismiss for Revisions' }).click()
  await expect(page.getByRole('button', { name: 'Accept Revisions' })).toBeVisible()
  await page.getByRole('button', { name: 'Accept Features' }).click()
  await page.getByRole('button', { name: 'Accept Revisions' }).click()
  await expect(page.getByTestId('ai-summary')).toHaveText('All done.')
  await expect(rows).toHaveCount(2)
  await expect(page.locator('#finding-features')).toContainText('Accepted from AI')
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await expect(page.getByText('Found by AI', { exact: true })).toBeVisible()
  await expect(page.locator('#field-revisions')).toHaveValue('2 rounds included')
  await expect(page.getByRole('group', { name: 'AI ideas for Revisions' })).toBeVisible()
  // Ask: each question with AI options can offer them to the client.
  await page.locator('#field-revisions').fill('')
  await page.getByRole('button', { name: /Get my questions/ }).click()
  await expect(page.getByRole('group', { name: 'AI options for Revisions' })).toBeVisible()
  await page.getByRole('button', { name: 'Offer these to the client for Revisions' }).click()
  await expect(page.locator('#q-revisions')).toHaveValue(/For example: 2 rounds included or 3 rounds included\.$/)
  // Undo puts the question back as it was.
  await page.getByRole('button', { name: 'Undo AI wording for Revisions' }).click()
  await expect(page.locator('#q-revisions')).not.toHaveValue(/For example/)
  await expect(page.getByTestId('undo-question')).toHaveCount(0)
  // Clicking an AI answer chip adds it to the brief and shows Undo; Undo removes it.
  await page.getByRole('group', { name: 'AI options for Revisions' }).getByRole('button', { name: '3 rounds included' }).click()
  await expect(page.getByTestId('undo-pick')).toContainText('Added to your brief')
  await page.getByRole('button', { name: 'Undo adding the AI answer for Revisions' }).click()
  await expect(page.getByTestId('undo-pick')).toHaveCount(0)
  expect(sent).toHaveLength(1)
})

test('the demo explains the AI second opinion without calling it', async ({ page }) => {
  let called = false
  await page.route('**/api/ai*', r => { called = true; return r.abort() })
  await page.goto('http://localhost:4174/#/demo')
  const ai = page.locator('section[aria-labelledby=ai-review-title]')
  await expect(ai).toContainText('Find what the rules missed')
  await expect(ai.getByRole('link', { name: 'Sign up to use AI' })).toBeVisible()
  expect(called).toBe(false)
})

test('a whole conversation goes to the AI in one request, even when sent twice quickly', async ({ page }) => {
  const sent: string[] = []
  await aiOn(page, b => { sent.push(String(b.text)); return { status: 200, json: { runs: [{ model: 'gemini:x', ok: true, result: { findings: [] } }] } } })
  const long = Array.from({ length: 70 }, (_, i) => `[12/03/2026, 10:${String(i % 60).padStart(2, '0')}] Priya: we want a website with a menu page and an order form, message ${i}`).join('\n')
  expect(long.length).toBeGreaterThan(3000)
  await check(page, long)
  await page.getByRole('button', { name: 'Get AI second opinion' }).dblclick()
  await expect(page.locator('section[aria-labelledby=ai-review-title]')).toContainText('Nothing to add')
  expect(sent).toHaveLength(1)
  expect(sent[0].length).toBeGreaterThan(3000)
})

test('the sidebar collapses to an icon rail, keeps the choice, and expands again', async ({ page }) => {
  await page.goto(GUEST)
  const side = page.getByRole('complementary', { name: 'Sidebar' })
  const wide = (await side.boundingBox())!.width
  await side.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(side.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(async () => (await side.boundingBox())!.width).toBeLessThan(wide / 2)
  // Icons keep their names for screen readers and as tooltips.
  await expect(side.getByRole('link', { name: 'AI settings' })).toHaveAttribute('title', 'AI settings')
  await page.reload()
  await expect(side.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
  await side.getByRole('button', { name: 'Expand sidebar' }).click()
  await expect(side.getByText('Workflow')).toBeVisible()
})

test('the sidebar can be hidden for the full width, by button or Ctrl+\\, and shown again', async ({ page }) => {
  await page.goto(GUEST)
  const side = page.getByRole('complementary', { name: 'Sidebar' })
  const main = page.locator('#main')
  const before = (await main.boundingBox())!.width
  await side.getByRole('button', { name: 'Hide sidebar' }).click()
  await expect(side).toHaveCount(0)
  const show = page.getByRole('button', { name: 'Show sidebar' })
  await expect(show).toBeFocused()
  await expect.poll(async () => (await main.boundingBox())!.width).toBeGreaterThan(before + 150)
  await page.reload()
  await expect(show).toBeVisible()
  await show.click()
  await expect(side.getByText('Workflow')).toBeVisible()
  await page.keyboard.press('Control+Backslash')
  await expect(side).toHaveCount(0)
  await page.keyboard.press('Control+Backslash')
  await expect(side).toBeVisible()
})

test('on a desktop the Paste tools and the samples each sit on one line', async ({ page }) => {
  for (const width of [1024, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(GUEST)
    const samples = page.getByRole('group', { name: 'Sample messages' })
    const chip = (await samples.getByRole('button').first().boundingBox())!
    expect((await samples.boundingBox())!.height, `samples at ${width}px`).toBeLessThan(chip.height + 8)
    const clip = (await page.getByRole('button', { name: /Upload chat or email/ }).boundingBox())!
    const check = (await page.getByRole('button', { name: 'Check this request' }).boundingBox())!
    expect(Math.abs(clip.y + clip.height / 2 - (check.y + check.height / 2)), `tools at ${width}px`).toBeLessThan(4)
  }
})

test('Review shows the counts and each group of findings in its own rounded box', async ({ page }) => {
  await page.goto(GUEST)
  await page.getByRole('button', { name: 'Vague request' }).click()
  await page.getByRole('button', { name: 'Check this request' }).click()
  const groups = page.getByTestId('finding-group')
  await expect(groups).toHaveCount(3)
  for (const box of [...await groups.all(), page.locator('dl:visible > div').first()]) {
    expect(parseFloat(await box.evaluate(el => getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(16)
  }
})

test('buttons react to hover (lift and glow), but a disabled button does not', async ({ page }) => {
  await page.goto(GUEST)
  const check = page.getByRole('button', { name: 'Check this request' })
  const style = () => check.evaluate(el => { const s = getComputedStyle(el); return { t: s.transform, sh: s.boxShadow } })
  await check.hover({ force: true })
  await page.waitForTimeout(250)
  expect((await style()).sh).toBe('none') // disabled while the box is empty
  await page.getByRole('button', { name: 'Vague request' }).click()
  await check.hover()
  await page.waitForTimeout(250)
  const on = await style()
  expect(on.sh).not.toBe('none')
  // A small lift and a slight enlarge: matrix(a, b, c, d, tx, ty) with a > 1
  expect(parseFloat(on.t.replace('matrix(', ''))).toBeGreaterThan(1)
})

test('hovering a finding shows a soft rounded highlight inside its card, not a flat full-width band', async ({ page }) => {
  await page.goto(GUEST)
  await page.getByRole('button', { name: 'Vague request' }).click()
  await page.getByRole('button', { name: 'Check this request' }).click()
  const row = page.locator('#finding-deliverable')
  await row.hover()
  await page.waitForTimeout(300)
  const s = await row.evaluate(el => {
    const b = getComputedStyle(el, '::before'), card = el.closest('section')!.getBoundingClientRect(), r = el.getBoundingClientRect()
    return { bg: getComputedStyle(el).backgroundColor, radius: parseFloat(b.borderRadius), opacity: parseFloat(b.opacity), inside: r.left - 8 >= card.left && r.right + 8 <= card.right }
  })
  expect(s.bg).toBe('rgba(0, 0, 0, 0)')
  expect(s.radius).toBeGreaterThanOrEqual(10)
  expect(s.opacity).toBeGreaterThan(0)
  expect(s.inside).toBe(true)
})

test('a long AI suggestion wraps onto several lines instead of being cut off', async ({ page }) => {
  const long = 'Launch live on your own domain after two rounds of minor tweaks, with all text and photos'
  await aiOn(page, () => ({ status: 200, json: { left: 29, runs: [{ model: 'gemini:x', ok: true, result: { findings: [
    { key: 'revisions', label: 'missing', quote: '', options: [long], ask: 'How many rounds of changes would you like included?' },
  ] } }] } }))
  await check(page, 'Hi, I need a 5 page website for my bakery with an online menu by March 10.')
  await page.getByRole('button', { name: 'Get AI second opinion' }).click()
  const row = page.getByTestId('ai-row').first()
  await expect(row).toContainText('Launch live on your own domain')
  const txt = row.getByTestId('ai-row-text')
  expect(await txt.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect((await txt.boundingBox())!.height).toBeGreaterThan(30)
  await page.locator('section[aria-labelledby=ai-review-title]').screenshot({ path: process.env.SHOT3 ?? 'test-results/ai-wrap.png' })
})
