import { defineConfig, loadEnv, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { handleAi } from './netlify/lib/aiCore'

export default defineConfig(({ mode }) => {
  // All variables from .env.local, including the AI keys (GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY). Only VITE_-prefixed ones ever reach the browser bundle;
  // this one is used here, on the dev server, the same way the Netlify Function uses it in production.
  const env = loadEnv(mode, process.cwd(), '')
  const aiRoute: Connect.NextHandleFunction = async (req, res) => {
    let raw = ''
    for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) break }
    let body: unknown = null
    try { body = raw ? JSON.parse(raw) : null } catch { body = null }
    const keys = { GEMINI_API_KEY: env.GEMINI_API_KEY, GEMINI_MODEL: env.GEMINI_MODEL, GROQ_API_KEY: env.GROQ_API_KEY, GROQ_MODEL: env.GROQ_MODEL, OPENROUTER_API_KEY: env.OPENROUTER_API_KEY, OPENROUTER_MODEL: env.OPENROUTER_MODEL, VITE_SUPABASE_URL: env.VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY: env.VITE_SUPABASE_ANON_KEY, AI_RATE_LIMIT: env.AI_RATE_LIMIT }
    const r = await handleAi(req.method ?? 'GET', body, keys, fetch, (req.url ?? '').split('?')[1] ?? '', String(req.headers.authorization ?? '').replace(/^Bearer /i, '') || undefined)
    res.statusCode = r.status
    res.setHeader('content-type', 'application/json')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify(r.json))
  }
  return {
    plugins: [react(), tailwind(), {
      name: 'briefready-ai-route',
      configureServer(server) { server.middlewares.use('/api/ai', aiRoute) },
      configurePreviewServer(server) { server.middlewares.use('/api/ai', aiRoute) },
    }],
  }
})
