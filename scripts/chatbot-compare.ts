// Runs the chatbot comparison from docs/testing/CHATBOT_COMPARISON.md and saves each full answer as a transcript.
// Run: npm run compare:chatbot   (needs GEMINI_API_KEY in .env.local; makes up to 9 requests)
// The model sees only the plain prompt from the protocol. It knows nothing about BriefReady.
// The key is read here, used only to call Google, and never printed or written.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'

const KEY = (readFileSync('.env.local', 'utf8').split(/\r?\n/).find(l => l.startsWith('GEMINI_API_KEY=')) ?? '').slice('GEMINI_API_KEY='.length).trim()
if (!KEY) { console.error('GEMINI_API_KEY is missing from .env.local'); process.exit(1) }

const REQUESTS: Record<string, string> = {
  S1: 'Build a modern website quickly.',
  S2: 'We need a 4 page website for our salon with a booking form and gallery. It must be mobile friendly. Budget is ₹30,000.',
  S3: 'Looking for a simple, minimal logo for my podcast. Maybe 2 revisions. Need it ASAP.',
}
const PLAIN = (r: string) => `A client sent me this request:\n\n"${r}"\n\nWrite a project brief for me.`
// Second condition (labelled in the results): the same prompt plus an instruction not to guess.
const CAREFUL = (r: string) => `${PLAIN(r)}\n\nOnly use what the client actually said. Do not guess: where something is missing, say so and ask.`

const RUNS: { model: string; condition: 'plain' | 'careful'; prompt: (r: string) => string }[] = [
  { model: 'gemini-3.5-flash-lite', condition: 'plain', prompt: PLAIN },
  { model: 'gemini-3.1-flash-lite', condition: 'plain', prompt: PLAIN },
  { model: 'gemini-3.5-flash-lite', condition: 'careful', prompt: CAREFUL },
]
const date = new Date().toISOString().slice(0, 10)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

async function ask(model: string, prompt: string): Promise<string> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 90_000)
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 1, ...(model.startsWith('gemini-3') ? { thinkingConfig: { thinkingLevel: 'low' } } : {}) } }),
      })
      if (res.ok) {
        const j = await res.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
        const text = (j.candidates?.[0]?.content?.parts ?? []).filter(p => p.text && !p.thought).map(p => p.text).join('')
        if (text.trim()) return text
      }
    } catch { /* retry */ } finally { clearTimeout(t) }
    await sleep(6000 * (attempt + 1))
  }
  throw new Error(`No answer from ${model}`)
}

async function main() {
  mkdirSync('docs/testing/transcripts', { recursive: true })
  const jobs = RUNS.flatMap(run => Object.entries(REQUESTS).map(([id, req]) => ({ run, id, req })))
  let next = 0
  await Promise.all([0, 1].map(async () => {
    while (next < jobs.length) {
      const { run, id, req } = jobs[next++]
      const file = `docs/testing/transcripts/${id}-${run.model}-${run.condition}-${date}.txt`
      if (existsSync(file)) { console.log('exists', file); continue }
      try {
        const out = await ask(run.model, run.prompt(req))
        writeFileSync(file, `Chatbot: ${run.model} (Google Gemini API), condition: ${run.condition}, date: ${date}\nNew conversation, no follow-up, no system prompt.\n\n--- PROMPT ---\n${run.prompt(req)}\n\n--- ANSWER ---\n${out}\n`)
        console.log('saved', file)
      } catch (e) { console.log('FAILED', file, (e as Error).message) }
    }
  }))
}
main()
