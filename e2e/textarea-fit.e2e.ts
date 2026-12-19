import { expect, test } from '@playwright/test'

// Question boxes on the Ask step must always be tall enough for their text, with no drag handle to shrink them.
test('question boxes grow with long text and cannot be resized smaller', async ({ page }) => {
  await page.goto('http://localhost:4173/')
  await page.fill('#request', 'Need a modern website quickly for my shop.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByRole('button', { name: /Build my brief/ }).click()
  await page.getByRole('button', { name: /Get my questions/ }).click()
  const box = page.locator('textarea[id^="q-"]').first()
  await expect(box).toBeVisible()
  expect(await box.evaluate(e => getComputedStyle(e).resize)).toBe('none')
  const fits = () => box.evaluate(e => e.scrollHeight <= e.clientHeight + 1)
  expect(await fits()).toBe(true)
  const before = (await box.boundingBox())!.height
  await box.fill('How will we both know the work is done? '.repeat(8))
  expect(await fits()).toBe(true)
  expect((await box.boundingBox())!.height).toBeGreaterThan(before)
  await page.setViewportSize({ width: 360, height: 700 })
  await expect.poll(fits).toBe(true) // the box re-measures after the resize, so allow a moment
})
