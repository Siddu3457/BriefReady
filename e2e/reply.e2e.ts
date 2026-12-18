import { expect, test } from '@playwright/test'

// "Copy reply to client": one click puts a ready WhatsApp message on the clipboard, in English or Hinglish.
const GUEST = 'http://localhost:4173/'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

async function check(page: import('@playwright/test').Page, text: string) {
  await page.goto(GUEST)
  await page.fill('#request', text)
  await page.getByRole('button', { name: 'Check this request' }).click()
}

test('English request: no copy buttons on Review; copy reply at the end, on the Ask step', async ({ page }) => {
  await check(page, 'Need a modern website quickly for my shop.')
  // Review is for reading: the copy buttons wait until the questions have been edited on the Ask step.
  await expect(page.getByRole('button', { name: 'Copy reply to client' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Copy questions to send/ })).toHaveCount(0)
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Get my questions/ }).click()
  const btn = page.getByRole('button', { name: 'Copy reply to client' })
  await btn.click()
  await expect(page.getByRole('button', { name: /Copied! Paste it in WhatsApp/ })).toBeVisible()
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  expect(clip).toMatch(/^Hi! Thanks for the details/)
  expect(clip).toContain('1. ')
  expect(clip).toContain('You said “quickly”')
  expect(clip.match(/^\d\. /gm)!.length).toBeLessThanOrEqual(5)
  await expect(page.getByRole('link', { name: /Open in WhatsApp/ })).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=Hi/)
})

test('Hinglish request gets a Hinglish reply, also on the Ask step', async ({ page }) => {
  await check(page, 'Bhai mujhe ek mast sa website chahiye apne gym ke liye, jaldi.')
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Get my questions/ }).click()
  await expect(page.locator('h1').first()).toHaveText('Questions to send')
  await expect(page.getByText(/WhatsApp message in Hinglish/)).toBeVisible()
  await page.getByRole('button', { name: 'Copy reply to client' }).click()
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  expect(clip).toMatch(/^Namaste ji!/)
  expect(clip).toContain('confirm karni')
})

test('unticking every question removes the reply button', async ({ page }) => {
  await check(page, 'Need a website for my shop by 10 March, budget 20000 rupees, 3 pages.')
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Get my questions/ }).click()
  for (const box of await page.locator('input[id^="ask-"]').all()) if (await box.isChecked()) await box.uncheck()
  await expect(page.getByRole('button', { name: 'Copy reply to client' })).toHaveCount(0)
})
