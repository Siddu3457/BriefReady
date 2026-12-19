// Tap-a-word picking for the "Did we miss something?" box. The picked words are one phrase: a range of words.
export type Word = { start: number; end: number }
export type Pick = { a: number; b: number } | null

export function splitWords(text: string): Word[] {
  return [...text.matchAll(/[\p{L}\p{M}\p{N}_'’-]+/gu)].map(m => ({ start: m.index!, end: m.index! + m[0].length }))
}

// One tap on word i: picks it, grows the phrase to reach it, trims an end, or clears the only word.
export function tapWord(p: Pick, i: number): Pick {
  if (!p) return { a: i, b: i }
  if (i < p.a) return { a: i, b: p.b }
  if (i > p.b) return { a: p.a, b: i }
  if (p.a === p.b) return null
  if (i === p.a) return { a: p.a + 1, b: p.b }
  return { a: p.a, b: i === p.b ? i - 1 : i }
}

export function pickedText(text: string, words: Word[], p: Pick): string {
  return p ? text.slice(words[p.a].start, words[p.b].end) : ''
}
