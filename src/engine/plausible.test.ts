import { describe, expect, it } from 'vitest'
import { plausibleProblem as p } from './plausible'

describe('plausibleProblem', () => {
  it('blocks picks that plainly cannot answer Deadline or Budget', () => {
    expect(p('deadline', 'Deadline', 'gallery')).toMatch(/doesn’t look like a date/)
    expect(p('deadline', 'Deadline', 'salon website')).not.toBeNull()
    expect(p('budget', 'Budget', 'booking system')).toMatch(/doesn’t look like a budget/)
  })
  it('lets real deadlines through, English and Hinglish', () => {
    for (const q of ['by March', 'next week', '15th', 'ASAP', 'tomorrow', 'before Diwali is not a date but has before', 'kal tak', 'jaldi', 'परसों तक', 'end of the month', 'within 2 weeks'])
      expect(p('deadline', 'Deadline', q), q).toBeNull()
  })
  it('lets real budgets through', () => {
    for (const q of ['₹30,000', 'around 2 lakh', 'budget is tight', '5 hazaar', 'sasta chahiye', 'under $500', 'cheap'])
      expect(p('budget', 'Budget', q), q).toBeNull()
  })
  it('accepts anything for other fields', () => {
    expect(p('features', 'Features', 'gallery')).toBeNull()
    expect(p('pages', 'Pages / scope', 'whatever')).toBeNull()
  })
})
