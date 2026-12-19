// Grows a text selection outward to whole words, so it never starts or ends inside a word.
const WORD = /[\p{L}\p{M}\p{N}_'’-]/u

export function snapOffsets(text: string, start: number, end: number): [number, number] {
  let s = start, e = end
  while (s > 0 && WORD.test(text[s - 1]) && s < text.length && WORD.test(text[s])) s--
  while (e < text.length && e > 0 && WORD.test(text[e]) && WORD.test(text[e - 1])) e++
  return [s, e]
}

export function snapRange(r: Range) {
  const sc = r.startContainer, ec = r.endContainer
  if (sc.nodeType === Node.TEXT_NODE) r.setStart(sc, snapOffsets(sc.textContent ?? '', r.startOffset, r.startOffset)[0])
  if (ec.nodeType === Node.TEXT_NODE) r.setEnd(ec, snapOffsets(ec.textContent ?? '', r.endOffset, r.endOffset)[1])
}
