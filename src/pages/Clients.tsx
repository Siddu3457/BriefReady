import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowButton } from '../components/Arrow'
import ClientForm from '../components/ClientForm'
import SetupNeeded from '../components/SetupNeeded'
import { IconPlus, IconUsers } from '../components/Icons'
import { useAuth } from '../lib/auth'
import Select from '../components/Select'
import { listBriefs } from '../lib/briefs'
import { filterClients, groupByClient, sortClients, summarise, summaryLine, type ClientSort, type ClientSummary } from '../lib/clientList'
import { addClient, ClientsNotSetUp, emptyClient, listClients, type Client, type ClientInput } from '../lib/clients'
import { navigate } from '../lib/router'
import { useToast } from '../lib/toast'
import { authMessage } from '../lib/validate'

// The client list: each client with a count of their briefs, and a form to add one.
export default function Clients() {
  const { configured, user } = useAuth()
  const notify = useToast()
  const h = useRef<HTMLHeadingElement>(null)
  const [rows, setRows] = useState<Client[] | null>(null)
  const [sums, setSums] = useState<Record<string, ClientSummary>>({})
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<ClientSort>('recent')
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => { h.current?.focus() }, [])
  useEffect(() => {
    if (!user) return
    setRows(null); setError(''); setMissing(false); setLoadFailed(false)
    listClients()
      .then(async list => {
        setRows(list)
        const briefs = await listBriefs().catch(() => [])
        const g = groupByClient(briefs)
        setSums(Object.fromEntries(Object.entries(g).map(([id, list]) => [id, summarise(list)])))
      })
      .catch(e => { setRows([]); if (e instanceof ClientsNotSetUp) setMissing(true); else { setLoadFailed(true); setError(`Could not load your clients. ${authMessage(e)}`) } })
  }, [user, attempt])

  async function add(input: ClientInput) {
    setBusy(true); setError('')
    try {
      const c = await addClient(input)
      setRows(r => [...(r ?? []), c])
      setAdding(false); notify(`Added ${c.name}`)
    } catch (e) { if (e instanceof ClientsNotSetUp) setMissing(true); else setError(`Could not add the client. ${authMessage(e)}`) }
    finally { setBusy(false) }
  }

  const shown = rows ? sortClients(filterClients(rows, query), sums, sort) : []
  const frame = (children: ReactNode) => <div className="narrow py-10 sm:py-14">{children}</div>
  if (!configured || !user) return frame(<div className="card space-y-4">
    <h1 ref={h} tabIndex={-1} className="text-[28px] font-semibold tracking-[-0.02em] outline-none">Sign in to keep clients</h1>
    <p className="text-muted">Clients group your saved briefs. They live in your account.</p>
    <ArrowButton variant="primary" onClick={() => navigate('/login')}>Sign in</ArrowButton>
  </div>)

  return frame(<div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 ref={h} tabIndex={-1} className="text-[32px] font-semibold tracking-[-0.02em] outline-none">Clients</h1>
        <p className="mt-1 text-muted">Group your briefs by client and keep their details in one place.</p>
      </div>
      {!missing && !adding && <button className="btn btn-primary" onClick={() => setAdding(true)}><IconPlus className="size-4" />Add client</button>}
    </div>
    {error && <p role="alert" className="rounded-[16px] border border-error bg-surface p-3 text-[15px] font-medium text-error">{error}</p>}
    {missing && <SetupNeeded />}

    {adding && <section aria-labelledby="add-client" className="panel rise space-y-4">
      <h2 id="add-client" className="text-[24px]">New client</h2>
      <ClientForm initial={emptyClient()} submitLabel="Add client" busy={busy} onSave={add} onCancel={() => setAdding(false)} idPrefix="new-client" />
    </section>}

    {!missing && <section aria-label="Your clients" className="card !p-2 sm:!p-3">
      {rows === null
        ? <div aria-busy="true" className="space-y-2 p-2"><div className="skeleton h-14 rounded-[16px]" /><div className="skeleton h-14 rounded-[16px]" /></div>
        : loadFailed
          ? <div className="space-y-3 p-4">
              <p className="font-medium">Your clients could not be loaded.</p>
              <button className="btn" onClick={() => setAttempt(a => a + 1)}>Try again</button>
            </div>
        : rows.length === 0
          ? <div className="space-y-3 p-4">
              <p className="font-medium">No clients yet. Add one to keep their briefs together.</p>
              <p className="text-[15px] text-muted">Pick a client when you save a brief, or move briefs to them from My briefs.</p>
              {!adding && <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><IconPlus className="size-4" />Add your first client</button>}
            </div>
          : <>
            <div className="flex flex-wrap items-center gap-2 p-2">
              <label htmlFor="client-search" className="sr-only">Search clients</label>
              <input id="client-search" type="search" className="field min-w-0 flex-[1_1_14rem]" placeholder="Search by name, company or email" value={query} onChange={e => setQuery(e.target.value)} maxLength={120} autoComplete="off" />
              <Select aria-label="Sort clients" variant="pill" size="sm" value={sort} onChange={v => setSort(v as ClientSort)}
                options={[{ value: 'recent', label: 'Recent first' }, { value: 'name', label: 'Name A–Z' }]} />
            </div>
            {shown.length === 0
              ? <p role="status" className="p-4 text-[15px] text-muted">No client matches “{query.trim()}”. <button type="button" className="underline underline-offset-4" onClick={() => setQuery('')}>Clear search</button></p>
              : <ul className="divide-y divide-line">{shown.map(c => {
              const s = sums[c.id] ?? summarise([])
              return <li key={c.id}>
                <a href={`#/client?id=${c.id}`} className="flex items-center gap-3 rounded-[14px] p-3 hover:bg-side">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-[15px] font-medium uppercase text-on-primary">{c.name.charAt(0) || <IconUsers className="size-4" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="block truncate text-[14px] text-muted">{[c.company, summaryLine(s)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="text-[14px] text-muted">Open</span>
                </a>
              </li>
            })}</ul>}
          </>}
    </section>}
    {!missing && <p className="text-[14px] text-muted">Client details stay in your account. They are never sent to AI.</p>}
  </div>)
}
