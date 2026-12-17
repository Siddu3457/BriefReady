import { describe, expect, it } from 'vitest'
import { cleanChat, inflate, readChatFile, textFromZip } from './chatFile'
import { analyzeThread } from '../engine/thread'

// A WhatsApp-style export zip made with Python's zipfile (deflate), holding a photo and _chat.txt.
const ZIP = 'UEsDBBQAAAAIAMYOkV3QIrHKEAAAAA4AAAAMAAAASU1HLTAwMDEuanBny8svKUpNzMmpTMwqSE0HAFBLAwQUAAAACADGDpFdVwhvSUsAAABkAAAACQAAAF9jaGF0LnR4dIs2NNI3MNQ3MtNRMDSwMjSNVQgoyqxMtFJwKk1JTy1RyCxWeNS009hAx8DAQI8r2tAErtrCysAIrjokI1UhCa4jL78cpMvEFKILAFBLAQIUAxQAAAAIAMYOkV3QIrHKEAAAAA4AAAAMAAAAAAAAAAAAAACAAQAAAABJTUctMDAwMS5qcGdQSwECFAMUAAAACADGDpFdVwhvSUsAAABkAAAACQAAAAAAAAAAAAAAgAE6AAAAX2NoYXQudHh0UEsFBgAAAAACAAIAcQAAAKwAAAAAAA=='
const bytes = () => Uint8Array.from(atob(ZIP), c => c.charCodeAt(0))

describe('chat file upload', () => {
  it('reads _chat.txt out of a WhatsApp export zip, skipping media', async () => {
    const t = await textFromZip(bytes().buffer)
    expect(t).toBe('[12/01/26, 10:15] Priya: Budget is ₹30,000.\n[14/01/26, 18:02] Priya: The budget is now ₹45,000.\n')
  })
  it('reads an uploaded zip or text file and analyses it as a conversation', async () => {
    const zip = await readChatFile(new File([bytes()], 'WhatsApp Chat.zip'))
    const txt = await readChatFile(new File(['\uFEFF\u200e[12/01/26, 10:15] Priya: Budget is ₹30,000.\r\n[14/01/26, 18:02] Priya: The budget is now ₹45,000.\r\n'], 'chat.txt'))
    expect(txt).toBe(zip)
    const r = analyzeThread(zip)
    expect(r.conflicts[0].chosen?.quote).toBe('₹45,000')
  })
  it('explains a zip with no chat inside', async () => {
    await expect(textFromZip(new ArrayBuffer(30))).rejects.toThrow('could not be read')
  })
  it('removes invisible direction marks', () => expect(cleanChat('\u200eHi\u202a')).toBe('Hi'))

  it('refuses a small zip that unzips to more than the limit (zip bomb)', async () => {
    const raw = new Blob([new Uint8Array(200_000).fill(65)]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const bomb = new Uint8Array(await new Response(raw).arrayBuffer())
    expect(bomb.length).toBeLessThan(2_000)
    await expect(inflate(bomb, 100_000)).rejects.toThrow(/too large once unzipped/)
    expect((await inflate(bomb, 300_000)).length).toBe(200_000)
  })
})
