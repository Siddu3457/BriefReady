// Reads an uploaded conversation in the browser: a WhatsApp "Export chat" file (.txt, or the .zip WhatsApp makes
// when media is included), or a saved email (.txt, .eml). Nothing is uploaded anywhere.
// Zip files are read with the browser's own DecompressionStream, so no extra library is needed.

export const CHAT_ACCEPT = '.txt,.zip,.eml,text/plain,application/zip,message/rfc822'
const MAX_BYTES = 5_000_000

const u16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8)
const u32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0

// Unzipped text is capped like the file itself, so a small "zip bomb" cannot fill the tab's memory.
export async function inflate(data: Uint8Array, max = MAX_BYTES): Promise<Uint8Array> {
  const reader = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > max) { await reader.cancel(); throw new Error('That chat is too large once unzipped. Export the chat without media, or upload the .txt file.') }
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

// The chat text inside a WhatsApp export zip: "_chat.txt" (iPhone) or "WhatsApp Chat with ….txt" (Android).
export async function textFromZip(buf: ArrayBuffer): Promise<string> {
  const b = new Uint8Array(buf)
  let end = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) if (u32(b, i) === 0x06054b50) { end = i; break }
  if (end < 0) throw new Error('This zip file could not be read.')
  const count = u16(b, end + 10)
  let p = u32(b, end + 16)
  const entries: { name: string; method: number; size: number; local: number }[] = []
  for (let k = 0; k < count && u32(b, p) === 0x02014b50; k++) {
    const nameLen = u16(b, p + 28), extra = u16(b, p + 30), comment = u16(b, p + 32)
    entries.push({ name: new TextDecoder().decode(b.subarray(p + 46, p + 46 + nameLen)), method: u16(b, p + 10), size: u32(b, p + 20), local: u32(b, p + 42) })
    p += 46 + nameLen + extra + comment
  }
  const txt = entries.filter(e => /\.txt$/i.test(e.name) && !e.name.startsWith('__MACOSX'))
  const entry = txt.find(e => /(^|\/)_chat\.txt$|whatsapp chat/i.test(e.name)) ?? txt[0]
  if (!entry) throw new Error('No chat text file was found in this zip. Export the chat again, or upload the .txt file.')
  const start = entry.local + 30 + u16(b, entry.local + 26) + u16(b, entry.local + 28)
  const raw = b.subarray(start, start + entry.size)
  const out = entry.method === 0 ? raw : entry.method === 8 ? await inflate(raw) : null
  if (!out) throw new Error('This zip uses a compression type the browser cannot open. Upload the .txt file instead.')
  return new TextDecoder().decode(out)
}

// WhatsApp marks some lines with invisible direction characters; drop them so the text reads cleanly.
export const cleanChat = (t: string) => t.replace(/^\uFEFF/, '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\r\n?/g, '\n')

export async function readChatFile(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error('That file is too large. Export the chat without media, or upload the .txt file.')
  const buf = await file.arrayBuffer()
  const b = new Uint8Array(buf)
  const isZip = b.length > 4 && u32(b, 0) === 0x04034b50
  return cleanChat(isZip ? await textFromZip(buf) : new TextDecoder().decode(buf))
}
