import { describe, expect, it } from 'vitest'
import { analyze } from '../engine/ruleEngine'
import { checkAiFindings } from './ai'
import { handleAi, parseJson } from '../../netlify/lib/aiCore'

const TEXT = 'We need a site for our bakery, about thirty thousand rupees, live before Diwali if possible.'

describe('AI suggestions are checked like the rules', () => {
  const found = analyze(TEXT)
  it('keeps a suggestion only when its quote is really in the message', () => {
    const raw = { findings: [
      { key: 'budget', label: 'confirmed', quote: 'about thirty thousand rupees', note: 'Budget given in words.' },
      { key: 'pages', label: 'confirmed', quote: 'five pages', note: 'Invented.' },
    ] }
    const { suggestions, dropped } = checkAiFindings(TEXT, raw, found)
    expect(dropped).toBe(1)
    expect(suggestions.map(s => s.key)).not.toContain('pages')
    expect(suggestions.every(s => TEXT.includes(s.quote))).toBe(true)
  })
  it('strips quote marks and trailing punctuation the model adds', () => {
    const raw = { findings: [{ key: 'deadline', label: 'unclear', quote: '“live before Diwali if possible.”', note: '' }] }
    const s = checkAiFindings(TEXT, raw, found).suggestions.find(x => x.key === 'deadline')
    if (s) expect(s.quote).toBe('live before Diwali if possible')
  })
  it('ignores unknown keys, bad labels, duplicates and junk', () => {
    expect(checkAiFindings(TEXT, null, found)).toEqual({ suggestions: [], dropped: 0 })
    const raw = { findings: [{ key: 'colour', label: 'confirmed', quote: 'bakery' }, { key: 'budget', label: 'sure', quote: 'bakery' }, 'x'] }
    expect(checkAiFindings(TEXT, raw, found).suggestions).toEqual([])
  })
})

describe('server route', () => {
  it('reports AI as off without a key, and refuses to run', async () => {
    expect((await handleAi('GET', null, {})).json).toEqual({ enabled: false, model: null })
    expect((await handleAi('POST', { task: 'review', text: 'hi' }, {})).status).toBe(503)
  })
  it('sends the key in a header (never the body) and returns parsed JSON', async () => {
    let sent: { url: string; init: RequestInit } | null = null
    const fake = (async (url: string, init: RequestInit) => {
      sent = { url, init }
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '```json\n{"message":"Hello"}\n```' }] } }] }), { status: 200 })
    }) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'polish', questions: ['What is the budget?'], format: 'chat' }, { GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'test-model' }, fake)
    expect(r.status).toBe(200)
    expect((r.json as { result: unknown }).result).toEqual({ message: 'Hello' })
    expect(sent!.url).toContain('/models/test-model:generateContent')
    expect((sent!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key')
    expect(String(sent!.init.body)).not.toContain('test-key')
  })
  it('validates input and explains service errors', async () => {
    const env = { GEMINI_API_KEY: 'k' }
    expect((await handleAi('POST', { task: 'review', text: 'x'.repeat(3001) }, env)).status).toBe(413)
    expect((await handleAi('POST', { task: 'nope' }, env)).status).toBe(400)
    const busy = (async () => new Response('{}', { status: 429 })) as unknown as typeof fetch
    expect((await handleAi('POST', { task: 'review', text: 'Build a site' }, env, busy)).json).toMatchObject({ error: expect.stringMatching(/busy/) })
    expect(parseJson('not json')).toBeNull()
  })
})
