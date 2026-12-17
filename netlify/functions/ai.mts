// Netlify Function: POST /api/ai (via the redirect in netlify.toml). Holds the AI keys on the server.
import { handleAi } from '../lib/aiCore'

export default async (req: Request): Promise<Response> => {
  if (Number(req.headers.get('content-length') ?? 0) > 60_000) return Response.json({ error: 'The message is too long for AI assist. Trim older messages and try again.' }, { status: 413 })
  let body: unknown = null
  if (req.method === 'POST') {
    try { body = await req.json() } catch { return Response.json({ error: 'Send JSON.' }, { status: 400 }) }
  }
  const e = process.env
  const keys = { GEMINI_API_KEY: e.GEMINI_API_KEY, GEMINI_MODEL: e.GEMINI_MODEL, GROQ_API_KEY: e.GROQ_API_KEY, GROQ_MODEL: e.GROQ_MODEL, OPENROUTER_API_KEY: e.OPENROUTER_API_KEY, OPENROUTER_MODEL: e.OPENROUTER_MODEL, VITE_SUPABASE_URL: e.VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY: e.VITE_SUPABASE_ANON_KEY, AI_RATE_LIMIT: e.AI_RATE_LIMIT }
  const r = await handleAi(req.method, body, keys, fetch, new URL(req.url).search.slice(1), (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '') || undefined, (req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim())
  return Response.json(r.json, { status: r.status, headers: { 'cache-control': 'no-store' } })
}
