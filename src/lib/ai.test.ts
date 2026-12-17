import { beforeEach, describe, expect, it } from 'vitest'
import { analyze } from '../engine/ruleEngine'
import { bestModel, bestTeam, checkAiFindings, mergeRuns, modelsFor, DEFAULT_SETTINGS, type ModelInfo } from './ai'
import { handleAi, MAX_TEXT, listModels, parseJson, parseRef, resetRateLimits } from '../../netlify/lib/aiCore'

beforeEach(resetRateLimits)

const TEXT = 'We need a site for our bakery, about thirty thousand rupees, live before Diwali if possible.'
const found = analyze(TEXT)

// A fake provider: answers with the given JSON, or fails with a status.
const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status })
const geminiSays = (o: unknown) => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] })
const openaiSays = (o: unknown) => json({ choices: [{ message: { content: 'Sure! ' + JSON.stringify(o) } }] })

describe('AI suggestions are checked like the rules', () => {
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
  it('ignores unknown keys, bad labels, duplicates and junk', () => {
    expect(checkAiFindings(TEXT, null, found)).toEqual({ suggestions: [], dropped: 0 })
    const raw = { findings: [{ key: 'colour', label: 'confirmed', quote: 'bakery' }, { key: 'budget', label: 'sure', quote: 'bakery' }, 'x'] }
    expect(checkAiFindings(TEXT, raw, found).suggestions).toEqual([])
  })
})

describe('several AIs working together', () => {
  const pages = { key: 'pages', label: 'unclear', quote: 'site', note: 'No page count.' }
  const hosting = { key: 'hosting', label: 'unclear', quote: 'live', note: 'Going live, but no host named.' }
  const runs = [
    { model: 'gemini:a', ok: true, result: { findings: [pages, hosting] } },
    { model: 'groq:b', ok: true, result: { findings: [pages] } },
    { model: 'openrouter:c:free', ok: false, error: 'busy' },
  ]
  it('counts agreement and, by default, keeps what most models agree on', () => {
    const m = mergeRuns(TEXT, runs, found, true)
    expect(m.answered).toBe(2)
    expect(m.suggestions.map(s => [s.key, s.votes])).toEqual([['pages', 2]])
    expect(m.hidden).toBe(1)
    expect(m.failed.map(f => f.model)).toEqual(['openrouter:c:free'])
  })
  it('shows everything when agreement is not required', () => {
    expect(mergeRuns(TEXT, runs, found, false).suggestions.map(s => s.key)).toEqual(['pages', 'hosting'])
  })
})

describe('best model suggestions', () => {
  const models: ModelInfo[] = [
    { id: 'groq:llama-3.1-8b-instant', provider: 'groq', label: '8B' },
    { id: 'groq:llama-3.3-70b-versatile', provider: 'groq', label: '70B' },
    { id: 'gemini:gemini-3.8-flash', provider: 'gemini', label: 'Flash' },
    { id: 'gemini:gemma-3-1b-it', provider: 'gemini', label: 'Gemma 1B' },
    { id: 'openrouter:openrouter/free', provider: 'openrouter', label: 'Free router' },
  ]
  it('picks a strong model, and one per provider for a team', () => {
    expect(bestModel(models, 'review')).toBe('gemini:gemini-3.8-flash')
    expect(bestTeam(models)).toEqual(['gemini:gemini-3.8-flash', 'groq:llama-3.3-70b-versatile', 'openrouter:openrouter/free'])
  })
  it('turns settings into a request', () => {
    expect(modelsFor('review', DEFAULT_SETTINGS)).toEqual({ mode: 'single', models: [] })
    expect(modelsFor('review', { ...DEFAULT_SETTINGS, mode: 'team', team: ['a:1', 'b:2'] })).toEqual({ mode: 'team', models: ['a:1', 'b:2'] })
    expect(modelsFor('polish', { ...DEFAULT_SETTINGS, mode: 'team', team: ['a:1'] })).toEqual({ mode: 'single', models: [] })
    expect(modelsFor('polish', { ...DEFAULT_SETTINGS, mode: 'choose', polish: 'groq:x' })).toEqual({ mode: 'single', models: ['groq:x'] })
  })
})

describe('server route', () => {
  const env = { GEMINI_API_KEY: 'g-key', GROQ_API_KEY: 'q-key', OPENROUTER_API_KEY: 'o-key' }
  it('reports AI as off without keys, and refuses to run', async () => {
    expect((await handleAi('GET', null, {})).json).toMatchObject({ enabled: false, model: null })
    expect((await handleAi('POST', { task: 'review', text: 'hi' }, {})).status).toBe(503)
  })
  it('lists providers and their connection state, never the keys', async () => {
    const r = await handleAi('GET', null, { GROQ_API_KEY: 'q-key' })
    expect(JSON.stringify(r.json)).not.toContain('q-key')
    expect(r.json).toMatchObject({ enabled: true, auto: ['groq:llama-3.3-70b-versatile'] })
  })
  it('accepts only free models from connected providers', () => {
    expect(parseRef('openrouter:meta/llama:free', env)).toBeTruthy()
    expect(parseRef('openrouter:openai/gpt-5', env)).toBeNull()
    expect(parseRef('gemini:gemini-3.8-flash', env)).toBeTruthy()
    expect(parseRef('gemini:some-pro', env)).toBeNull()
    expect(parseRef('groq:llama-3.3-70b-versatile', { GEMINI_API_KEY: 'g' })).toBeNull()
  })
  it('sends each key only in its own header, and switches model when one is busy', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return url.includes('googleapis') ? json({}, 429) : openaiSays({ message: 'Hello' })
    }) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'polish', questions: ['What is the budget?'], format: 'chat' }, env, fake)
    expect(r.status).toBe(200)
    expect(r.json).toMatchObject({ model: 'groq:llama-3.3-70b-versatile', result: { message: 'Hello' }, skipped: [{ model: 'gemini:gemini-3.8-flash' }] })
    expect((calls[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe('g-key')
    expect((calls[1].init.headers as Record<string, string>).authorization).toBe('Bearer q-key')
    expect(calls.every(c => !String(c.init.body).includes('-key'))).toBe(true)
  })
  it('falls back to a lighter model from the same provider when only one is connected', async () => {
    const tried: string[] = []
    const fake = (async (url: string) => { tried.push(url); return url.includes('3.8-flash') ? json({}, 503) : geminiSays({ message: 'Hi' }) }) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'polish', questions: ['Budget?'] }, { GEMINI_API_KEY: 'g' }, fake)
    expect(r.json).toMatchObject({ model: 'gemini:gemini-3.5-flash-lite', skipped: [{ error: expect.stringMatching(/overloaded/) }] })
    expect(tried).toHaveLength(2)
  })
  it('runs a team side by side and reports each model', async () => {
    const fake = (async (url: string) => url.includes('googleapis') ? geminiSays({ findings: [] }) : url.includes('openrouter') ? json({}, 500) : openaiSays({ findings: [] })) as unknown as typeof fetch
    const r = await handleAi('POST', { task: 'review', text: TEXT, mode: 'team' }, env, fake)
    const runs = (r.json as { runs: { model: string; ok: boolean }[] }).runs
    expect(runs.map(x => [x.model.split(':')[0], x.ok])).toEqual([['gemini', true], ['groq', true], ['openrouter', false]])
  })
  it('lists only free text models from live provider lists', async () => {
    const fake = (async (url: string) => {
      if (url.includes('googleapis')) return json({ models: [{ name: 'models/gemini-3.8-flash', displayName: 'Gemini 3.8 Flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-3.8-pro' }, { name: 'models/text-embedding-005' }] })
      if (url.includes('groq')) return json({ data: [{ id: 'llama-3.3-70b-versatile' }, { id: 'whisper-large-v3' }] })
      return json({ data: [{ id: 'meta/llama:free', name: 'Llama (free)', pricing: { prompt: '0', completion: '0' } }, { id: 'openai/gpt-5', pricing: { prompt: '0.01', completion: '0.03' } }] })
    }) as unknown as typeof fetch
    const { models } = await listModels({ ...env, GEMINI_MODEL: 'gemini-3.8-flash' }, fake)
    const ids = models.map(m => m.id).sort()
    expect(ids).toEqual(['gemini:gemini-3.8-flash', 'groq:llama-3.3-70b-versatile', 'openrouter:meta/llama:free', 'openrouter:openrouter/free'])
  })
  it('validates input and reads JSON wrapped in prose', async () => {
    expect((await handleAi('POST', { task: 'review', text: 'x'.repeat(MAX_TEXT + 1) }, env)).status).toBe(413)
    expect((await handleAi('POST', { task: 'nope' }, env)).status).toBe(400)
    expect(parseJson('Here you go: {"a":1} thanks')).toEqual({ a: 1 })
    expect(parseJson('not json')).toBeNull()
  })
})

describe('AI needs a sign-in when accounts are set up', () => {
  const env = { GEMINI_API_KEY: 'g', VITE_SUPABASE_URL: 'https://p.supabase.co', VITE_SUPABASE_ANON_KEY: 'anon' }
  const supabase = (ok: boolean) => (async (url: string) => (url.includes('/auth/v1/user') ? json({}, ok ? 200 : 401) : geminiSays({ message: 'Hi' }))) as unknown as typeof fetch
  it('refuses a call with no token, or a token Supabase rejects', async () => {
    expect((await handleAi('POST', { task: 'polish', questions: ['Budget?'] }, env, supabase(true))).status).toBe(401)
    expect((await handleAi('POST', { task: 'polish', questions: ['Budget?'] }, env, supabase(false), '', 'bad-token')).status).toBe(401)
    expect((await handleAi('GET', null, env, supabase(true), 'list=1')).status).toBe(401)
  })
  it('lets a signed-in user through, and keeps the plain status public', async () => {
    expect((await handleAi('POST', { task: 'polish', questions: ['Budget?'] }, env, supabase(true), '', 'good-token')).status).toBe(200)
    expect((await handleAi('GET', null, env, supabase(false))).status).toBe(200)
  })
})
