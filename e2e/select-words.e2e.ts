import { expect, test } from '@playwright/test'

// "Did we miss something?": a selection that starts or ends mid-word snaps out to whole words.
test('selecting part of a word in the message selects the whole word', async ({ page }) => {
  await page.goto('http://localhost:4173/')
  await page.fill('#request', 'Need a salon website with a booking system by March.')
  await page.getByRole('button', { name: 'Check this request' }).click()
  await page.getByText('Did we miss something?').click()
  const box = page.locator('.pick-text')
  await box.scrollIntoViewIfNeeded()
  // Select from the middle of "salon" to the middle of "booking" (this is what a sloppy drag does).
  await box.evaluate(el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let sn: Node | null = null, en: Node | null = null, n: Node | null
    while ((n = w.nextNode())) { const t = n.textContent!; if (!sn && t.includes('salon')) sn = n; if (t.includes('booking')) en = n }
    const r = document.createRange()
    r.setStart(sn!, sn!.textContent!.indexOf('alon')); r.setEnd(en!, en!.textContent!.indexOf('booking') + 4)
    const sel = getSelection()!; sel.removeAllRanges(); sel.addRange(r)
  })
  
  await box.dispatchEvent('mouseup')
  const got = await page.evaluate(() => getSelection()!.toString())
  expect(got).toBe('salon website with a booking')
  await page.screenshot({ path: process.env.SHOT ?? 'test-results/select-after.png', fullPage: false })
})
