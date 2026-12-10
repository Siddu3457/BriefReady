// Netlify Function: POST /api/ai (via the redirect in netlify.toml). Holds GEMINI_API_KEY on the server.
import { handleAi } from '../lib/aiCore'

export default async (req: Request): Promise<Response> => {
  if (Number(req.headers.get('content-length') ?? 0) > 20_000) return Response.json({ error: 'Request too large.' }, { status: 413 })
  let body: unknown = null
  if (req.method === 'POST') {
    try { body = await req.json() } catch { return Response.json({ error: 'Send JSON.' }, { status: 400 }) }
  }
  const r = await handleAi(req.method, body, { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL })
  return Response.json(r.json, { status: r.status, headers: { 'cache-control': 'no-store' } })
}
