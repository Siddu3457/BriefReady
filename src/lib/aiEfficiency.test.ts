// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyze } from '../engine/ruleEngine'
import { aiPolish, aiReview, clearAiCache, DEFAULT_SETTINGS, hashKey, hasCachedReview, openKeys, reviewKey } from './ai'
import { callsLeft, focusKeys, handleAi, resetRateLimits, reviewPrompt } from '../../netlify/lib/aiCore'

// The AI is called only when it adds something, and never twice for the same question.
const TEXT = 'Hi, I need a website for my bakery by March 10. Call me on 98765 43210. Customers should order cakes online.'
const found = analyze(TEXT)
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const ok = { mode: 'single', model: 'gemini:x', skipped: [], masked: 1, left: 29, runs: [{ model: 'gemini:x', ok: true, result: { findings: [] } }] }

let calls: { body: Record<string, unknown> }[]
function fakeFetch(answer: () => Response | Promise<Response>) {
  calls = []
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => { calls.push({ body: JSON.parse(String(init?.body ?? '{}')) }); return answer() }))
}
beforeEach(() => { clearAiCache(); resetRateLimits() })
afterEach(() => vi.unstubAllGlobals())

describe('asking the AI only about what the rules left open', () => {
  it('lists the Unclear and Missing decisions, or all of them when every one is confirmed', () => {
    const keys = openKeys(found)
    expect(keys.length).toBeGreaterThan(0)
    expect(keys.every(k => found.find(f => f.key === k)!.label !== 'confirmed')).toBe(true)
    const allConfirmed = found.map(f => ({ ...f, label: 'confirmed' as const }))
    expect(openKeys(allConfirmed)).toHaveLength(found.length)
  })
  it('the server prompt names only the decisions asked about', () => {
    const p = reviewPrompt(['budget', 'deadline'])
    expect(p).toContain('- budget (')
    expect(p).toContain('- deadline (')
    expect(p).not.toContain('- hosting (')
    expect(p.length).toBeLessThan(reviewPrompt().length)
  })
  it('ignores unknown keys and falls back to every decision', () => {
    expect(focusKeys(['budget', 'nonsense'])).toEqual(['budget'])
    expect(focusKeys(['nonsense']).length).toBe(found.length)
    expect(focusKeys('budget').length).toBe(found.length)
  })
  it('sends the open keys with the request', async () => {
    fakeFetch(() => reply(ok))
    await aiReview(TEXT, DEFAULT_SETTINGS, ['budget', 'pages'])
    expect(calls[0].body.keys).toEqual(['budget', 'pages'])
    expect(String(calls[0].body.text)).not.toContain('98765')
  })
  it('the provider sees the short prompt when keys are sent', async () => {
    let system = ''
    const provider = (async (_u: string, init: RequestInit) => {
      system = JSON.parse(String(init.body)).systemInstruction.parts[0].text
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"findings":[]}' }] } }] }))
    }) as unknown as typeof fetch
    await handleAi('POST', { task: 'review', text: TEXT, keys: ['budget'] }, { GEMINI_API_KEY: 'g' }, provider)
    expect(system).toContain('- budget (')
    expect(system).not.toContain('- pages (')
  })
})

describe('never asking twice', () => {
  it('reuses the answer for the same message and settings, with no second call', async () => {
    fakeFetch(() => reply(ok))
    const keys = openKeys(found)
    const a = await aiReview(TEXT, DEFAULT_SETTINGS, keys)
    expect(hasCachedReview(TEXT, DEFAULT_SETTINGS, keys)).toBe(true)
    const b = await aiReview(TEXT, DEFAULT_SETTINGS, keys)
    expect(calls).toHaveLength(1)
    expect(a.cached).toBe(false)
    expect(b.cached).toBe(true)
    expect(a.left).toBe(29)
  })
  it('two presses while the request is on its way share one request', async () => {
    fakeFetch(() => new Promise(r => setTimeout(() => r(reply(ok)), 20)))
    await Promise.all([aiReview(TEXT, DEFAULT_SETTINGS), aiReview(TEXT, DEFAULT_SETTINGS)])
    expect(calls).toHaveLength(1)
  })
  it('asks again when the message, the decisions or the model change', async () => {
    fakeFetch(() => reply(ok))
    await aiReview(TEXT, DEFAULT_SETTINGS, ['budget'])
    await aiReview(TEXT + ' Thanks!', DEFAULT_SETTINGS, ['budget'])
    await aiReview(TEXT, DEFAULT_SETTINGS, ['budget', 'pages'])
    await aiReview(TEXT, { ...DEFAULT_SETTINGS, mode: 'choose', review: 'groq:llama' }, ['budget'])
    expect(calls).toHaveLength(4)
  })
  it('the key does not depend on the order of decisions', () => {
    expect(reviewKey(TEXT, DEFAULT_SETTINGS, ['a', 'b'])).toBe(reviewKey(TEXT, DEFAULT_SETTINGS, ['b', 'a']))
    expect(hashKey('x')).toBe(hashKey('x'))
    expect(hashKey('x')).not.toBe(hashKey('y'))
  })
  it('does not keep a failed answer, so Try again really tries again', async () => {
    let n = 0
    fakeFetch(() => (n++ === 0 ? reply({ error: 'Busy' }, 429) : reply(ok)))
    await expect(aiReview(TEXT, DEFAULT_SETTINGS)).rejects.toThrow('Busy')
    expect(hasCachedReview(TEXT, DEFAULT_SETTINGS, [])).toBe(false)
    await expect(aiReview(TEXT, DEFAULT_SETTINGS)).resolves.toBeTruthy()
    expect(calls).toHaveLength(2)
  })
  it('reuses a polished draft for the same questions', async () => {
    fakeFetch(() => reply({ model: 'gemini:x', result: { message: 'Hello!' }, skipped: [] }))
    await aiPolish(['Budget?'], 'email', DEFAULT_SETTINGS)
    const again = await aiPolish(['Budget?'], 'email', DEFAULT_SETTINGS)
    expect(again.cached).toBe(true)
    expect(calls).toHaveLength(1)
  })
})

describe('telling the user how many AI checks are left', () => {
  it('the status says the hourly limit, and each answer says what is left', async () => {
    const env = { GEMINI_API_KEY: 'g', AI_RATE_LIMIT: '5' }
    const status = await handleAi('GET', null, env)
    expect((status.json as { limit: number }).limit).toBe(5)
    const provider = (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"findings":[]}' }] } }] }))) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'review', text: TEXT }, env, provider, '', undefined, '1.2.3.4')
    expect((r.json as { left: number }).left).toBe(4)
    expect(callsLeft('ip:1.2.3.4', env)).toBe(4)
    expect(callsLeft('x', { AI_RATE_LIMIT: '0' })).toBeNull()
  })
})

describe('AI ideas to fix what is still open', () => {
  it('keeps short, tidy options and a question for open items only', async () => {
    const { aiFixesFrom } = await import('./aiCheck')
    const open = found.find(f => f.label !== 'confirmed')!
    const confirmed = found.find(f => f.label === 'confirmed')!
    const raw = { findings: [
      { key: open.key, label: 'missing', options: ['  "Two rounds"  ', 'Two rounds', 'x'.repeat(200), 'Three rounds', 'Four'], ask: 'How many  rounds\nof changes?' },
      { key: confirmed.key, label: 'confirmed', options: ['Should be ignored'], ask: 'Ignored?' },
      { key: 'nonsense', options: ['a'] },
      { key: open.key, options: ['duplicate key'] },
    ] }
    const fixes = aiFixesFrom(raw, found)
    expect(fixes).toHaveLength(1)
    expect(fixes[0].key).toBe(open.key)
    expect(fixes[0].options).toHaveLength(3)
    expect(fixes[0].options[0]).toBe('Two rounds')
    expect(fixes[0].options[1].length).toBeLessThanOrEqual(60)
    expect(fixes[0].ask).toBe('How many rounds of changes?')
    expect(aiFixesFrom(null, found)).toEqual([])
  })
  it('come from the same answer as the suggestions, with no extra call', async () => {
    const open = found.find(f => f.label !== 'confirmed')!
    fakeFetch(() => reply({ ...ok, runs: [{ model: 'gemini:x', ok: true, result: { findings: [{ key: open.key, label: 'missing', quote: '', options: ['A', 'B'], ask: 'Which one?' }] } }] }))
    const { mergeRuns } = await import('./ai')
    const r = await aiReview(TEXT, DEFAULT_SETTINGS, openKeys(found))
    const merged = mergeRuns(TEXT, r.runs, found, true)
    expect(merged.fixes.map(f => f.key)).toEqual([open.key])
    expect(calls).toHaveLength(1)
  })
  it('the prompt asks for options and a question on open items', () => {
    expect(reviewPrompt()).toContain('"options"')
    expect(reviewPrompt()).toContain('"ask"')
  })
})
