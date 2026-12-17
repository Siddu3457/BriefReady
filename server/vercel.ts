// Vercel Function: /api/ai. Holds the AI keys on the server, like netlify/functions/ai.mts does on Netlify.
// Vercel runs the bundled file api/ai.js, built from this file by `npm run build:api` (the bundle is committed,
// so the deploy does not depend on build order). Both hosts share the same logic in netlify/lib/aiCore.ts.
import { handleAi } from '../netlify/lib/aiCore'

type Req = { method?: string; url?: string; headers: Record<string, string | string[] | undefined>; body?: unknown; on: (e: string, f: (c?: unknown) => void) => void }
type Res = { statusCode: number; setHeader: (k: string, v: string) => void; end: (s: string) => void }

// A whole conversation (12,000 characters) as JSON, with room for escaped newlines and quotes.
export const MAX_BODY = 60_000
const TOO_BIG = Symbol('too big')

async function readBody(req: Req): Promise<unknown> {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'string') { try { return JSON.parse(req.body) } catch { return null } }
    return req.body
  }
  return new Promise(resolve => {
    let raw = ''
    let big = false
    req.on('data', c => { if (big) return; raw += String(c); if (raw.length > MAX_BODY) { big = true; raw = '' } })
    req.on('end', () => { if (big) return resolve(TOO_BIG); try { resolve(raw ? JSON.parse(raw) : null) } catch { resolve(null) } })
    req.on('error', () => resolve(null))
  })
}

export default async function handler(req: Req, res: Res) {
  const send = (status: number, json: unknown) => {
    res.statusCode = status
    res.setHeader('content-type', 'application/json')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify(json))
  }
  const method = req.method ?? 'GET'
  const body = method === 'POST' ? await readBody(req) : null
  if (body === TOO_BIG || JSON.stringify(body ?? '').length > MAX_BODY) return send(413, { error: 'The message is too long for AI assist. Trim older messages and try again.' })
  if (method === 'POST' && body === null) return send(400, { error: 'Send JSON.' })
  const e = process.env
  const keys = { GEMINI_API_KEY: e.GEMINI_API_KEY, GEMINI_MODEL: e.GEMINI_MODEL, GROQ_API_KEY: e.GROQ_API_KEY, GROQ_MODEL: e.GROQ_MODEL, OPENROUTER_API_KEY: e.OPENROUTER_API_KEY, OPENROUTER_MODEL: e.OPENROUTER_MODEL, VITE_SUPABASE_URL: e.VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY: e.VITE_SUPABASE_ANON_KEY, AI_RATE_LIMIT: e.AI_RATE_LIMIT }
  const query = (req.url ?? '').split('?')[1] ?? ''
  const auth = String(req.headers.authorization ?? '').replace(/^Bearer /i, '') || undefined
  const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim()
  const r = await handleAi(method, body, keys, fetch, query, auth, ip)
  send(r.status, r.json)
}
declare const process: { env: Record<string, string | undefined> }
