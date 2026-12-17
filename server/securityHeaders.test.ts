// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
const headers = (JSON.parse(read('vercel.json')).headers[0].headers as { key: string; value: string }[])
const csp = headers.find(h => h.key === 'Content-Security-Policy')!.value

describe('security headers', () => {
  it('sends the basic hardening headers', () => {
    const keys = headers.map(h => h.key)
    for (const k of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) expect(keys).toContain(k)
  })
  it('CSP blocks inline scripts except the theme script in index.html (hash must match)', () => {
    const script = read('index.html').match(/<script>([\s\S]*?)<\/script>/)![1]
    const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`
    expect(csp).toContain(`script-src 'self' ${hash}`)
    expect(csp).not.toMatch(/script-src[^;]*unsafe-(inline|eval)/)
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
  })
  it('Netlify sends the same policy', () => {
    expect(read('netlify.toml')).toContain(csp)
  })
})
