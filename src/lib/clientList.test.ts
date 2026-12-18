import { describe, expect, it } from 'vitest'
import type { BriefSummary } from './briefs'
import type { Client } from './clients'
import { filterBriefs, filterClients, groupByClient, sortClients, summarise, summaryLine } from './clientList'

const b = (id: string, client_id: string | null, created_at: string, status: BriefSummary['status'] = 'draft'): BriefSummary =>
  ({ id, title: id, created_at, has_original: false, client_id, status })
const c = (id: string, name: string, created_at = '2026-01-01', extra: Partial<Client> = {}): Client =>
  ({ id, name, email: null, phone: null, company: null, notes: null, created_at, ...extra })

describe('client summary', () => {
  it('says so when there are no briefs', () => expect(summaryLine(summarise([]))).toBe('No briefs yet'))
  it('counts briefs, shows the latest status and what is still open', () => {
    const s = summarise([b('1', 'a', '2026-12-01', 'approved'), b('2', 'a', '2026-12-05', 'sent'), b('3', 'a', '2026-12-03', 'draft')])
    expect(s.latest?.id).toBe('2')
    expect(s.open).toBe(2)
    expect(summaryLine(s)).toBe('3 briefs · latest Sent · 2 not approved yet')
  })
  it('says all approved when nothing is open', () => expect(summaryLine(summarise([b('1', 'a', '2026-12-01', 'approved')]))).toBe('1 brief · latest Approved · all approved'))
  it('leaves status out on a database without it', () => expect(summaryLine(summarise([b('1', 'a', '2026-12-01', null)]))).toBe('1 brief'))
  it('groups briefs by client and skips those with none', () => {
    const g = groupByClient([b('1', 'a', 'x'), b('2', null, 'x'), b('3', 'a', 'x')])
    expect(Object.keys(g)).toEqual(['a'])
    expect(g.a).toHaveLength(2)
  })
})

describe('client search', () => {
  const list = [c('1', 'Asha Rao', undefined, { company: 'Lotus Salon' }), c('2', 'Ben', undefined, { email: 'ben@studio.in' })]
  it('keeps everyone for an empty search', () => expect(filterClients(list, '  ')).toHaveLength(2))
  it('matches name, company and email without caring about case', () => {
    expect(filterClients(list, 'ASHA').map(x => x.id)).toEqual(['1'])
    expect(filterClients(list, 'lotus').map(x => x.id)).toEqual(['1'])
    expect(filterClients(list, 'studio.in').map(x => x.id)).toEqual(['2'])
  })
  it('finds nothing for an unknown word', () => expect(filterClients(list, 'zzz')).toEqual([]))
})

describe('client sort', () => {
  const list = [c('1', 'Asha', '2026-01-01'), c('2', 'Ben', '2026-02-01'), c('3', 'Chen', '2026-03-01')]
  const by = { '1': summarise([b('x', '1', '2026-12-10')]), '2': summarise([b('y', '2', '2026-12-01')]) }
  it('puts the most recently active client first, new clients by date added', () => {
    expect(sortClients(list, by, 'recent').map(x => x.id)).toEqual(['1', '2', '3'])
  })
  it('sorts by name A to Z', () => expect(sortClients(list, by, 'name').map(x => x.name)).toEqual(['Asha', 'Ben', 'Chen']))
  it('does not change the list it was given', () => { const copy = [...list]; sortClients(list, by, 'recent'); expect(list).toEqual(copy) })
})

describe('filterBriefs', () => {
  const clients = [c('c1', 'Acme Studio'), c('c2', 'Zed')]
  const list = [
    { ...b('1', 'c1', '2026-12-01', 'sent'), title: 'Salon website' },
    { ...b('2', 'c2', '2026-12-02', 'draft'), title: 'Logo (v2) [final]' },
    { ...b('3', null, '2026-12-03', null), title: 'Café menu' },
  ]
  it('filters by status, and "all" keeps everything', () => {
    expect(filterBriefs(list, '', clients, 'sent').map(x => x.id)).toEqual(['1'])
    expect(filterBriefs(list, '', clients, 'approved')).toEqual([])
    expect(filterBriefs(list, '', clients, 'all')).toHaveLength(3)
  })
  it('combines the status filter with the search', () => {
    expect(filterBriefs(list, 'salon', clients, 'sent').map(x => x.id)).toEqual(['1'])
    expect(filterBriefs(list, 'salon', clients, 'draft')).toEqual([])
  })
  it('keeps everything for an empty or blank search', () => {
    expect(filterBriefs(list, '', clients)).toHaveLength(3)
    expect(filterBriefs(list, '   ', clients)).toHaveLength(3)
  })
  it('matches the brief name, ignoring case', () => expect(filterBriefs(list, 'SALON', clients).map(x => x.id)).toEqual(['1']))
  it('matches the client name', () => expect(filterBriefs(list, 'acme', clients).map(x => x.id)).toEqual(['1']))
  it('matches the status', () => expect(filterBriefs(list, 'draft', clients).map(x => x.id)).toEqual(['2']))
  it('treats special characters literally', () => {
    expect(filterBriefs(list, '(v2) [', clients).map(x => x.id)).toEqual(['2'])
    expect(filterBriefs(list, '.*', clients)).toEqual([])
    expect(filterBriefs(list, '\\', clients)).toEqual([])
  })
  it('matches accents and ignores extra spaces', () => expect(filterBriefs(list, '  café ', clients).map(x => x.id)).toEqual(['3']))
  it('still searches names when clients are unavailable', () => {
    expect(filterBriefs(list, 'acme', null)).toEqual([])
    expect(filterBriefs(list, 'menu', null)).toHaveLength(1)
  })
  it('handles a long list', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ ...b(`id${i}`, null, '2026-12-01'), title: `Brief ${i}` }))
    expect(filterBriefs(many, 'brief 4999', null)).toHaveLength(1)
  })
})
