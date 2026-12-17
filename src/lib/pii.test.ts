import { beforeEach, describe, expect, it } from 'vitest'
import { describeMasked, maskPii, maskedCount, unmaskPii } from './pii'
import { analyze } from '../engine/ruleEngine'
import { checkAiFindings } from './aiCheck'
import { handleAi, resetRateLimits, takeCall } from '../../netlify/lib/aiCore'

const MSG = 'Hi, I am Priya (priya.k@bakery.in, +91 98765 43210). Budget ₹30,000-50,000, maybe 30000-50000. Launch by 15/01/2027. Call 022-2345 6789 or my US line 415-555-0123.'

describe('masking personal details', () => {
  it('hides emails, phone numbers and amounts, and keeps dates', () => {
    const m = maskPii(MSG)
    expect(m.text).not.toContain('priya.k@bakery.in')
    expect(m.text).not.toContain('98765')
    expect(m.text).not.toContain('2345 6789')
    expect(m.text).not.toContain('555-0123')
    expect(m.text).toContain('[email 1]')
    expect(m.text).toContain('[phone 1]')
    expect(m.text).toContain('Budget [amount 1]-[amount 2], maybe 30000-50000.')
    expect(m.text).toContain('15/01/2027')
    expect(m.counts).toEqual({ email: 1, phone: 3, amount: 2 })
    expect(describeMasked(m.counts)).toBe('1 email address, 2 amounts and 3 phone numbers')
  })
  it('hides card, Aadhaar-style ID and PAN numbers', () => {
    const m = maskPii('Card 4111 1111 1111 1111, Aadhaar 2345 6789 0123, PAN ABCDE1234F, 10 pages.')
    expect(m.text).toBe('Card [card number 1], Aadhaar [ID number 1], PAN [PAN 1], 10 pages.')
    expect(maskedCount(m)).toBe(3)
  })
  it('gives the same detail the same placeholder, and masking twice changes nothing', () => {
    const m = maskPii('a@b.co then a@b.co and c@d.org')
    expect(m.text).toBe('[email 1] then [email 1] and [email 2]')
    expect(maskPii(m.text).text).toBe(m.text)
    expect(maskedCount(maskPii(m.text))).toBe(0)
  })
  it('leaves a brief with no personal details alone', () => {
    const t = 'We need a 5 page website for our bakery by 12 March, built with Next.js, 2 revisions, around 2 weeks.'
    expect(maskPii(t)).toEqual({ text: t, map: {}, counts: {} })
  })
  it('hides links, keeping the full stop outside', () => {
    const m = maskPii('Like https://example.com/menu. Or www.foo.in, or bakery.in!')
    expect(m.text).toBe('Like [link 1]. Or [link 2], or [link 3]!')
    expect(m.map['[link 1]']).toBe('https://example.com/menu')
  })
  it('hides exact amounts in their common shapes, but keeps the hedge words', () => {
    const cases: [string, string][] = [
      ['Budget is ₹30,000.', 'Budget is [amount 1].'],
      ['budget is around 40000 for the site', 'budget is around [amount 1] for the site'],
      ['about 30k, or 2 lakh max', 'about [amount 1], or [amount 2] max'],
      ['Rs. 25000 or $500 to 800', '[amount 1] or [amount 2] to [amount 3]'],
      ['30000-50000 rupees', '[amount 1]-[amount 2]'],
      ['5 pages, 3 revisions, 10 photos', '5 pages, 3 revisions, 10 photos'],
    ]
    for (const [a, b] of cases) expect(maskPii(a).text).toBe(b)
  })
  it('puts the details back in any shape of AI answer', () => {
    const m = maskPii(MSG)
    const answer = { findings: [{ key: 'approvals', quote: 'Priya ([email 1], [phone 1])', note: 'x' }], n: 3 }
    expect(unmaskPii(answer, m.map).findings[0].quote).toBe('Priya (priya.k@bakery.in, +91 98765 43210)')
    expect(unmaskPii('[email 9] stays', m.map)).toBe('[email 9] stays')
  })
  it('a restored AI quote still passes the check against the original message', () => {
    const m = maskPii(MSG)
    const raw = unmaskPii({ findings: [{ key: 'budget', label: 'unclear', quote: 'Budget ₹30,000-50,000', note: 'A range.' }, { key: 'approvals', label: 'unclear', quote: 'I am Priya ([email 1]', note: 'Contact.' }] }, m.map)
    const { dropped } = checkAiFindings(MSG, raw, analyze(MSG))
    expect(dropped).toBe(0)
  })
})

const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status })
const geminiSays = (o: unknown) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] })

describe('the server masks before calling the provider', () => {
  beforeEach(resetRateLimits)
  it('never sends emails or phones to the provider, and restores them in the answer', async () => {
    const sent: string[] = []
    const fake = (async (_url: string, init: RequestInit) => {
      sent.push(String(init.body))
      return geminiSays({ findings: [{ key: 'approvals', label: 'unclear', quote: 'priya.k@bakery.in → [email 1]', note: 'ok' }] })
    }) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'review', text: MSG, client: { name: 'Priya Bakes', email: 'owner@client.com' } }, { GEMINI_API_KEY: 'g' }, fake)
    expect(r.status).toBe(200)
    expect(sent.join()).not.toMatch(/priya\.k@bakery\.in|98765|owner@client\.com|Priya Bakes/)
    expect(sent.join()).toContain('[email 1]')
    expect(sent.join()).not.toMatch(/30,000/)
    expect(sent.join()).toContain('[amount 1]')
    expect(sent.join()).toContain('hidden for privacy')
    expect(r.json).toMatchObject({ masked: 6, result: { findings: [{ quote: 'priya.k@bakery.in → priya.k@bakery.in' }] } })
  })
  it('masks polish questions too', async () => {
    const sent: string[] = []
    const fake = (async (_u: string, init: RequestInit) => { sent.push(String(init.body)); return geminiSays({ message: 'Can we email you at [email 1]?' }) }) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'polish', questions: ['Is “ravi@shop.com” the right email?'] }, { GEMINI_API_KEY: 'g' }, fake)
    expect(sent.join()).not.toContain('ravi@shop.com')
    expect(r.json).toMatchObject({ result: { message: 'Can we email you at ravi@shop.com?' }, masked: 1 })
  })
})

describe('per-user AI rate limit', () => {
  beforeEach(resetRateLimits)
  const env = { GEMINI_API_KEY: 'g', AI_RATE_LIMIT: '3', VITE_SUPABASE_URL: 'https://p.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon' }
  const fake = (async (url: string, init: RequestInit) => {
    if (url.includes('/auth/v1/user')) return json({ id: `user-${(init.headers as Record<string, string>).authorization.slice(-1)}` })
    return geminiSays({ message: 'Hi' })
  }) as unknown as typeof fetch
  const ask = (token: string) => handleAi('POST', { task: 'polish', questions: ['Budget?'] }, env, fake, '', token)
  it('stops a user after the hourly limit, without affecting another user', async () => {
    for (let i = 0; i < 3; i++) expect((await ask('token-a')).status).toBe(200)
    const blocked = await ask('token-a')
    expect(blocked.status).toBe(429)
    expect(blocked.json).toMatchObject({ error: expect.stringContaining('3 times in the last hour'), retryAfter: expect.any(Number) })
    expect((await ask('token-b')).status).toBe(200)
  })
  it('does not count bad requests, and lets calls through again after an hour', async () => {
    for (let i = 0; i < 5; i++) expect((await handleAi('POST', { task: 'nope' }, env, fake, '', 'token-c')).status).toBe(400)
    expect((await ask('token-c')).status).toBe(200)
    const t0 = 1_000_000
    for (let i = 0; i < 3; i++) expect(takeCall('x', env, t0 + i)).toBe(0)
    expect(takeCall('x', env, t0 + 10)).toBeGreaterThan(3500)
    expect(takeCall('x', env, t0 + 60 * 60 * 1000 + 5)).toBe(0)
  })
  it('can be switched off with AI_RATE_LIMIT=0', () => {
    for (let i = 0; i < 100; i++) expect(takeCall('y', { AI_RATE_LIMIT: '0' })).toBe(0)
  })
})
