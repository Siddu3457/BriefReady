// Tests for the Round 3 reliability fixes: bad input, refresh, slow or failing servers, limits.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyze } from '../engine/ruleEngine'
import { looksLikeText, nothingFound, overLimitNote } from './inputChecks'
import { clearDraft, loadDraft, parseDraft, saveDraft, type Draft } from './draft'
import { fetchWithTimeout } from './supabase'
import { aiStatusMessage, post } from './ai'
import { authMessage } from './validate'
import { handleAi, MAX_TEXT, rateLimit, resetRateLimits } from '../../netlify/lib/aiCore'
import handler, { MAX_BODY } from '../../server/vercel'

describe('bad input gets a plain answer', () => {
  it('rejects text with no words, and binary files read as text', () => {
    expect(looksLikeText('!!!! #### ???? 1234')).toBe(false)
    expect(looksLikeText('\u0089PNG\u0000\u0000\u0000\u0000\u0001\u0002\ufffd\ufffd IHDR')).toBe(false)
    expect(looksLikeText('')).toBe(false)
  })
  it('accepts real messages in English, Hindi and Hinglish', () => {
    expect(looksLikeText('Hi, I need a website for my bakery.')).toBe(true)
    expect(looksLikeText('नमस्ते, मुझे एक वेबसाइट चाहिए')).toBe(true)
    expect(looksLikeText('bhai ek website chahiye, budget 20k')).toBe(true)
    expect(looksLikeText('[12/03/2026, 10:00] Priya: hi\n\tthanks\r\n')).toBe(true)
  })
  it('flags text where nothing matched', () => {
    expect(nothingFound(analyze('asdf'))).toBe(true)
    expect(nothingFound(analyze('I need a 5 page website by March 10, budget 40000 rupees.'))).toBe(false)
    expect(nothingFound([])).toBe(false)
  })
  it('says when pasted text was cut to fit', () => {
    expect(overLimitNote(100, 3000)).toBe('')
    expect(overLimitNote(15000, 12000)).toMatch(/first 12,000 characters were kept \(it had 15,000\)/)
  })
})

const draft = (over: Partial<Draft> = {}): Draft => ({
  v: 1, snap: { v: 1, found: analyze('I need a website'), edits: {}, items: [], removed: [], qEdits: {}, qOff: {}, chat: false },
  text: 'I need a website', input: 'I need a website', step: 2, reached: 3, thread: null, opened: null, reply: '', changes: null, ...over,
})

describe('work survives a refresh', () => {
  let store: Record<string, string>
  beforeEach(() => {
    store = {}
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v }, removeItem: (k: string) => { delete store[k] } })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('saves and restores the step and the brief', () => {
    saveDraft(draft())
    const d = loadDraft()!
    expect(d.step).toBe(2); expect(d.reached).toBe(3); expect(d.text).toBe('I need a website'); expect(d.snap.found.length).toBeGreaterThan(0)
  })
  it('keeps nothing for an empty paste box, and clears on sign-out', () => {
    saveDraft(draft({ input: '', snap: { ...draft().snap, found: [] } }))
    expect(loadDraft()).toBeNull()
    saveDraft(draft()); clearDraft()
    expect(loadDraft()).toBeNull()
  })
  it('drops broken or unknown saved data instead of crashing', () => {
    expect(parseDraft('{not json')).toBeNull()
    expect(parseDraft(JSON.stringify({ v: 2 }))).toBeNull()
    expect(parseDraft(JSON.stringify({ v: 1, text: 'x', input: 'x', snap: {} }))).toBeNull()
  })
  it('never restores a result screen without a result, or an impossible step', () => {
    expect(parseDraft(JSON.stringify(draft({ step: 9, reached: -1 })))!.step).toBe(4)
    const empty = parseDraft(JSON.stringify(draft({ snap: { ...draft().snap, found: [] }, step: 3 })))!
    expect(empty.step).toBe(0); expect(empty.input).toBe('I need a website')
  })
  it('carries on when storage is blocked', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') }, removeItem: () => { throw new Error('blocked') } })
    expect(() => saveDraft(draft())).not.toThrow()
    expect(loadDraft()).toBeNull()
    expect(() => clearDraft()).not.toThrow()
  })
})

describe('a server that never answers does not hang the app', () => {
  it('gives up on a database request after the time limit, with a clear message', async () => {
    const never: typeof fetch = (_i, init) => new Promise((_r, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
    const f = fetchWithTimeout(30, never)
    await expect(f('http://x')).rejects.toThrow(/took too long/)
    expect(authMessage(new Error('The server took too long to answer. Check your connection and try again.'))).toMatch(/took too long/)
  })
  it('passes normal answers through', async () => {
    const f = fetchWithTimeout(1000, async () => new Response('ok'))
    expect(await (await f('http://x')).text()).toBe('ok')
  })
  it('stops waiting for the AI and says so', async () => {
    vi.stubGlobal('fetch', ((_i: RequestInfo, init?: RequestInit) => new Promise((_r, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))) as typeof fetch)
    await expect(post({ task: 'review', text: 'hi' }, 30)).rejects.toThrow(/took too long/)
    vi.unstubAllGlobals()
  })
  it('explains an AI error page that is not our JSON', async () => {
    vi.stubGlobal('fetch', (async () => new Response('<html>Gateway timeout</html>', { status: 504 })) as typeof fetch)
    await expect(post({ task: 'review', text: 'hi' })).rejects.toThrow(/took too long/)
    vi.unstubAllGlobals()
    expect(aiStatusMessage(429)).toMatch(/busy/)
    expect(aiStatusMessage(401)).toMatch(/sign in/i)
    expect(aiStatusMessage(500)).toMatch(/did not answer/)
  })
  it('turns an expired sign-in into a plain message', () => {
    expect(authMessage({ message: 'JWT expired' })).toMatch(/sign-in has expired/)
  })
})

describe('AI limits match the paste box', () => {
  beforeEach(resetRateLimits)
  const env = { GEMINI_API_KEY: 'k' }
  const fake = (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"findings":[]}' }] } }] }))) as unknown as typeof fetch

  it('accepts a whole 12,000-character conversation for review (it used to stop at 3,000)', async () => {
    const r = await handleAi('POST', { task: 'review', text: 'I need a website. '.repeat(666) }, env, fake)
    expect(r.status).toBe(200)
    expect(MAX_TEXT).toBeGreaterThanOrEqual(12000)
  })
  it('refuses longer text with a message that says what to do', async () => {
    const r = await handleAi('POST', { task: 'review', text: 'x'.repeat(MAX_TEXT + 1) }, env, fake)
    expect(r.status).toBe(413)
    expect((r.json as { error: string }).error).toMatch(/Trim older messages/)
  })
  it('an empty AI_RATE_LIMIT keeps the default limit; only 0 turns it off', () => {
    expect(rateLimit({})).toBe(30)
    expect(rateLimit({ AI_RATE_LIMIT: '' })).toBe(30)
    expect(rateLimit({ AI_RATE_LIMIT: '  ' })).toBe(30)
    expect(rateLimit({ AI_RATE_LIMIT: 'abc' })).toBe(30)
    expect(rateLimit({ AI_RATE_LIMIT: '0' })).toBe(0)
    expect(rateLimit({ AI_RATE_LIMIT: '5' })).toBe(5)
  })
  it('the Vercel route answers an oversized body with 413, not "Send JSON"', async () => {
    const chunks = ['{"task":"review","text":"', 'x'.repeat(MAX_BODY), '"}']
    const req = { method: 'POST', url: '/api/ai', headers: {}, on: (e: string, f: (c?: unknown) => void) => { if (e === 'data') chunks.forEach(c => f(c)); if (e === 'end') setTimeout(() => f(), 0) } }
    let body = ''
    const res = { statusCode: 0, setHeader: () => {}, end: (s: string) => { body = s } }
    await handler(req, res)
    expect(res.statusCode).toBe(413)
    expect(body).toMatch(/too long/)
  })
})
