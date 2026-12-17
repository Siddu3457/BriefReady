import { describe, expect, it } from 'vitest'
import { pdfName } from './PrintBrief'

describe('PDF file name', () => {
  it('uses the brief title and client', () => expect(pdfName('Bakery website brief', 'Priya Sharma')).toBe('Bakery website brief - Priya Sharma'))
  it('falls back to Project brief', () => expect(pdfName(undefined, null)).toBe('Project brief'))
  it('drops characters file systems reject', () => expect(pdfName('Logo: v2 / final?', 'A|B')).toBe('Logo v2 final - A B'))
})
