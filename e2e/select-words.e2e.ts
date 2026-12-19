import { expect, test } from '@playwright/test'

// "Did we miss something?": one tap on a word picks it, more taps build a phrase, Confirm selection uses it.
test('tap words to pick a phrase, then confirm it', async ({ page }) => {
  await page.goto('http://localhost:4173/')
  await page.fill('#request', 'Need a salon website with a booking system by March.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByText('Did we miss something?').click()
  const box = page.getByTestId('word-picker')
  await box.scrollIntoViewIfNeeded()
  await expect(box.getByText('salon', { exact: true })).toHaveCSS('cursor', 'pointer')
  await box.getByText('salon', { exact: true }).click()
  await expect(box.locator('.pick-word.on')).toHaveText(['salon'])
  await box.getByText('website', { exact: true }).click()
  await expect(box.locator('.pick-word.on')).toHaveText(['salon', 'website'])
  await box.getByText('website', { exact: true }).click()
  await box.getByText('salon', { exact: true }).click()
  await expect(box.locator('.pick-word.on')).toHaveCount(0)
  await box.getByText('by', { exact: true }).click()
  await box.getByText('March', { exact: true }).click()
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/pick.png' })
  await page.getByRole('button', { name: 'Confirm selection' }).click()
  await expect(page.getByText('Marked as confirmed')).toBeVisible()
})
