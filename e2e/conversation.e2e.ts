import { expect, test } from '@playwright/test'

// The conversation feature must be findable without a walkthrough: a hint, a one-click sample, and the result.
test('WhatsApp conversation sample shows the changed budget', async ({ page }) => {
  await page.goto('http://localhost:4173/')
  await expect(page.getByTestId('thread-hint')).toBeHidden()
  await page.getByRole('button', { name: 'WhatsApp conversation' }).hover()
  await expect(page.getByTestId('thread-hint')).toBeVisible()
  await expect(page.getByTestId('thread-hint')).toContainText('WhatsApp or email thread')
  await page.getByRole('button', { name: 'WhatsApp conversation' }).click()
  await page.getByRole('button', { name: 'Check this request' }).click()
  await expect(page.getByRole('heading', { name: 'Conversation of 3 messages' })).toBeVisible()
  await expect(page.getByText('One decision changed during the conversation')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Original conversation' })).toBeVisible()
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/conversation.png', fullPage: true })
})
