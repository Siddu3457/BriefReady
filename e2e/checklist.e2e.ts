import { expect, test } from '@playwright/test'

// Deliverables checklist: items built from what the client confirmed are locked (tick only), the user's own items stay editable.
const GUEST = 'http://localhost:4173/'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

test('confirmed deliverable is locked; own items can be edited and removed; the export matches', async ({ page }) => {
  await page.goto(GUEST)
  await page.fill('#request', 'I need a logo for my bakery.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()

  const list = page.locator('section[aria-labelledby="checklist-title"]')
  await expect(list.getByText('Deliverable: logo')).toBeVisible()
  // No remove button and no text box for the confirmed item, just a lock and a tick box.
  await expect(list.getByRole('button', { name: 'Remove: Deliverable: logo' })).toHaveCount(0)
  await expect(list.getByRole('textbox', { name: 'Checklist item', exact: true })).toHaveCount(0)
  await expect(list.getByRole('img', { name: /Locked: confirmed by the client/ })).toBeVisible()
  await expect(list.getByRole('status')).toHaveText('0 of 1 done')
  await list.getByRole('checkbox', { name: 'Done: Deliverable: logo' }).check()
  await expect(list.getByRole('status')).toHaveText('1 of 1 done')

  // The user's own item can be added, edited and removed.
  await list.getByRole('textbox', { name: 'New checklist item' }).fill('Send invoice')
  await list.getByRole('button', { name: 'Add' }).click()
  const own = list.getByRole('textbox', { name: 'Checklist item', exact: true })
  await own.fill('Send invoice by Friday')
  await page.getByRole('button', { name: 'Copy brief' }).click()
  const md = await page.evaluate(() => navigator.clipboard.readText())
  expect(md).toContain('## Deliverables checklist (1 of 2 done)')
  expect(md).toContain('- [x] Deliverable: logo')
  expect(md).toContain('- [ ] Send invoice by Friday')

  await list.getByRole('button', { name: 'Remove: Send invoice by Friday' }).click()
  await expect(own).toHaveCount(0)
  await expect(list.getByText('Deliverable: logo')).toBeVisible()
})

test('every confirmed row is locked, not only the deliverable', async ({ page }) => {
  await page.goto(GUEST)
  await page.fill('#request', 'I need a website for my salon with 4 pages and a booking form. It must be mobile friendly.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  const list = page.locator('section[aria-labelledby="checklist-title"]')
  const rows = list.locator('li')
  expect(await rows.count()).toBeGreaterThanOrEqual(3)
  await expect(list.getByRole('img', { name: /Locked: confirmed by the client/ })).toHaveCount(await rows.count())
  await expect(list.getByRole('textbox', { name: 'Checklist item', exact: true })).toHaveCount(0)
  await expect(list.getByRole('button', { name: /^Remove:/ })).toHaveCount(0)
  await expect(list.getByText(/Edit, tick, remove or add your own/)).toHaveCount(0)
})

test('locked rows follow edits to the brief field; junk and duplicate custom items are refused', async ({ page }) => {
  await page.goto(GUEST)
  await page.fill('#request', 'We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  const list = page.locator('section[aria-labelledby="checklist-title"]')
  const field = page.locator('#field-features')
  await field.fill('booking form, gallery, offers page')
  await expect(list.getByText('Features: booking form, gallery, offers page')).toBeVisible()

  const box = list.getByRole('textbox', { name: 'New checklist item' })
  for (const junk of [';utx', 'll y;ykj', 'ab', 'jpin', 'srh je', '   ']) {
    await box.fill(junk)
    await list.getByRole('button', { name: 'Add' }).click()
    await expect(list.getByRole('alert')).toBeVisible()
    await expect(list.getByRole('textbox', { name: 'Checklist item', exact: true })).toHaveCount(0)
  }
  await box.fill('Send invoice')
  await list.getByRole('button', { name: 'Add' }).click()
  await expect(list.getByRole('alert')).toHaveCount(0)
  await box.fill('send invoice')
  await list.getByRole('button', { name: 'Add' }).click()
  await expect(list.getByRole('alert')).toHaveText(/already on the list/)
})

test('suggestion chips add an item in one click and then disappear', async ({ page }) => {
  await page.goto(GUEST)
  await page.fill('#request', 'I need a logo for my bakery.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  const list = page.locator('section[aria-labelledby="checklist-title"]')
  await list.getByRole('button', { name: 'Source files', exact: true }).click()
  await expect(list.getByRole('textbox', { name: 'Checklist item', exact: true })).toHaveValue('Source files')
  await expect(list.getByRole('button', { name: 'Source files', exact: true })).toHaveCount(0)
})
