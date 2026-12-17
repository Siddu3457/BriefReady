// Builds NoGuessWork_BriefReady_Round3.pdf from report-round3.html with headless Chromium (Playwright).
// Run from the repository root after `npm install`: node docs/submission/build-round3.cjs
const { chromium } = require('playwright')
const path = require('path')
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage()
  await p.goto('file://' + path.join(__dirname, 'report-round3.html'), { waitUntil: 'networkidle' })
  await p.evaluate(() => document.fonts.ready)
  await p.pdf({ path: path.join(__dirname, 'NoGuessWork_BriefReady_Round3.pdf'), preferCSSPageSize: true, printBackground: true })
  await b.close()
  console.log('Wrote docs/submission/NoGuessWork_BriefReady_Round3.pdf')
})()
