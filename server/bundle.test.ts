import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { describe, expect, it } from 'vitest'

// Vercel runs the committed bundle api/ai.js, not the TypeScript source. If someone edits server/vercel.ts or
// netlify/lib/aiCore.ts and forgets `npm run build:api`, the live AI route silently runs old code.
// This test rebuilds the bundle in memory, with the same options as the build:api script, and compares.
describe('api/ai.js bundle', () => {
  it('matches a fresh build of server/vercel.ts (run `npm run build:api` if this fails)', async () => {
    const out = await build({ entryPoints: ['server/vercel.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node18', write: false, outfile: 'api/ai.js', logLevel: 'silent' })
    const fresh = out.outputFiles[0].text
    const committed = readFileSync('api/ai.js', 'utf8')
    expect(committed === fresh, 'api/ai.js is out of date. Run `npm run build:api` and commit api/ai.js.').toBe(true)
  }, 20_000)
})
