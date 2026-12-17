import { expect, test, type Page } from '@playwright/test'

// The moving 3D background is decorative: hidden from screen readers, never catches clicks, and holds still for people who ask for reduced motion.
const GUEST = 'http://localhost:4173/'
// The canvas's own pixels, so text and the blinking caret in front of it do not count
const pixels = (p: Page) => p.getByTestId('bg-3d').evaluate(c => (c as HTMLCanvasElement).toDataURL())

test('the 3D background is decorative and moves', async ({ page }) => {
  await page.goto(GUEST)
  const bg = page.getByTestId('bg-3d')
  await expect(bg).toHaveAttribute('aria-hidden', 'true')
  await expect(bg).toHaveCSS('pointer-events', 'none')
  const a = await pixels(page)
  await page.waitForTimeout(600)
  expect((await pixels(page)) === a).toBe(false)
  // Text and buttons in front of it still work
  await page.fill('#request', 'Hi, I need a 5 page website for my bakery by March 10.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await expect(page.locator('h1').first()).toContainText('still need an answer')
})

test('the 3D background holds still with reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(GUEST)
  const bg = page.getByTestId('bg-3d')
  await expect(bg).toBeAttached()
  await page.waitForTimeout(300)
  const a = await pixels(page)
  await page.waitForTimeout(600)
  expect((await pixels(page)) === a).toBe(true)
  await ctx.close()
})
