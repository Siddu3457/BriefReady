import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowButton } from '../components/Arrow'
import ClientForm from '../components/ClientForm'
import SetupNeeded from '../components/SetupNeeded'
import { IconCopy, IconPlus, IconMail, IconPencil, IconTrash } from '../components/Icons'
import { useAuth } from '../lib/auth'
import RenameForm from '../components/RenameForm'
import StatusPicker from '../components/StatusPicker'
import { BRIEF_STATUSES, duplicateBrief, getBrief, listBriefs, renameBrief, setBriefClient, setBriefStatus, StatusNotSetUp, type BriefStatus, type BriefSummary } from '../lib/briefs'
import { ClientsNotSetUp, getClient, removeClient, restoreClient, toInput, updateClient, type Client, type ClientInput } from '../lib/clients'
import { navigate } from '../lib/router'
import { loadWork, startBriefFor } from '../lib/snapshot'
import { useToast } from '../lib/toast'
import { authMessage } from '../lib/validate'

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

// One client: their details (edit or delete) and the briefs saved for them.
export default function ClientPage({ id }: { id: string }) {
  const { user } = useAuth()
  const notify = useToast()
  const h = useRef<HTMLHeadingElement>(null)
  const [client, setClient] = useState<Client | null>(null)
  const [briefs, setBriefs] = useState<BriefSummary[] | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'notfound'>('loading')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState('')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const copying = useRef(new Set<string>())

  useEffect(() => { if (state !== 'loading') h.current?.focus() }, [state])
  useEffect(() => {
    if (!user || !id) { setState('notfound'); return }
    setState('loading'); setError(''); setEditing(false); setConfirmDelete(false)
    Promise.all([getClient(id), listBriefs(id)])
      .then(([c, b]) => { setClient(c); setBriefs(b); setState('ok') })
      .catch(e => {
        if (e instanceof ClientsNotSetUp) setState('missing')
        else if ((e as { code?: string })?.code === 'PGRST116') setState('notfound')
        else { setState('notfound'); setError(`Could not load this client. ${authMessage(e)}`) }
      })
  }, [user, id, attempt])

  async function save(input: ClientInput) {
    setBusy('client'); setError('')
    try { setClient(await updateClient(id, input)); setEditing(false); notify('Client updated') }
    catch (e) { setError(`Could not save the changes. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function remove() {
    setBusy('client')
    try {
      const gone = await removeClient(client!)
      notify(`Deleted ${gone.client.name}. Their briefs are still in My briefs.`, {
        label: 'Undo',
        run: () => { restoreClient(gone).then(() => { notify(`Restored ${gone.client.name}`); navigate(`/client?id=${gone.client.id}`) }, e => notify(`Could not undo. ${authMessage(e)}`)) },
      })
      navigate('/clients')
    }
    catch (e) { setError(`Could not delete. ${authMessage(e)}`); setBusy('') }
  }
  async function open(b: BriefSummary) {
    setBusy(b.id)
    try { const row = await getBrief(b.id); loadWork(row.brief, row.original_text ?? '', 2, { title: row.title, clientId: row.client_id, id: row.id }); navigate('/app') }
    catch (e) { setError(`Could not open that brief. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function rename(id: string, raw: string) {
    const title = await renameBrief(id, raw)
    setBriefs(r => r?.map(x => x.id === id ? { ...x, title } : x) ?? r); setRenaming(null); notify('Renamed')
  }
  async function duplicate(b: BriefSummary) {
    if (copying.current.has(b.id)) return
    copying.current.add(b.id); setBusy(b.id); setError('')
    try {
      const copy = await duplicateBrief(b.id)
      setBriefs(r => r ? [copy, ...r] : r)
      notify(`Copied as “${copy.title}”`)
    } catch (e) { setError(`Could not duplicate “${b.title}”. ${authMessage(e)}`) }
    finally { copying.current.delete(b.id); setBusy('') }
  }
  async function unlink(b: BriefSummary) {
    setBusy(b.id)
    try { await setBriefClient(b.id, null); setBriefs(r => r?.filter(x => x.id !== b.id) ?? r); notify(`Removed “${b.title}” from ${client?.name}`) }
    catch (e) { setError(`Could not change that brief. ${authMessage(e)}`) } finally { setBusy('') }
  }

  async function changeStatus(b: BriefSummary, status: BriefStatus) {
    setBusy(b.id)
    try {
      await setBriefStatus(b.id, status)
      setBriefs(r => r?.map(x => x.id === b.id ? { ...x, status } : x) ?? r)
      notify(`“${b.title}” is now ${BRIEF_STATUSES.find(s => s.value === status)?.label}`)
    } catch (e) { setError(e instanceof StatusNotSetUp ? e.message : `Could not change the status. ${authMessage(e)}`) } finally { setBusy('') }
  }

  const frame = (children: ReactNode) => <div className="narrow py-10 sm:py-14">
    <a href="#/clients" className="mb-4 inline-block text-[15px] text-muted underline-offset-4 hover:underline">← All clients</a>{children}</div>
  if (state === 'loading') return frame(<div className="card space-y-3" aria-busy="true"><div className="skeleton h-8 w-48 rounded-[10px]" /><div className="skeleton h-16 rounded-[16px]" /></div>)
  if (state === 'missing') return frame(<div className="space-y-4"><h1 ref={h} tabIndex={-1} className="text-[32px] font-semibold outline-none">Client</h1><SetupNeeded /></div>)
  if (state === 'notfound' || !client) return frame(<div className="card space-y-4">
    <h1 ref={h} tabIndex={-1} className="text-[28px] font-semibold outline-none">Client not found</h1>
    <p className="text-muted">{error || 'It may have been deleted.'}</p>
    <div className="flex flex-wrap gap-3">
      {error && <button className="btn" onClick={() => setAttempt(n => n + 1)}>Try again</button>}
      <ArrowButton variant="primary" onClick={() => navigate('/clients')}>Back to clients</ArrowButton>
    </div>
  </div>)

  const details: [string, ReactNode][] = ([
    ['Company', client.company],
    ['Email', client.email && <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 underline underline-offset-4"><IconMail className="size-4" />{client.email}</a>],
    ['Phone', client.phone && <a href={`tel:${client.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4">{client.phone}</a>],
    ['Notes', client.notes && <span className="whitespace-pre-wrap">{client.notes}</span>],
  ] as [string, ReactNode][]).filter(([, v]) => v)

  return frame(<div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <h1 ref={h} tabIndex={-1} className="min-w-0 break-words text-[32px] font-semibold tracking-[-0.02em] outline-none">{client.name}</h1>
      {!editing && !confirmDelete && <div className="flex gap-2">
        <button className="btn btn-primary" onClick={() => { startBriefFor(id); navigate('/app') }}><IconPlus className="size-4" />New brief</button>
        <button className="btn" onClick={() => setEditing(true)}><IconPencil className="size-4" />Edit</button>
        <button className="btn !px-3" aria-label={`Delete ${client.name}`} onClick={() => setConfirmDelete(true)}><IconTrash className="size-4" /></button>
      </div>}
    </div>
    {error && <p role="alert" className="rounded-[16px] border border-error bg-surface p-3 text-[15px] font-medium text-error">{error}</p>}

    {confirmDelete && <div className="flex flex-wrap items-center gap-2 rounded-[16px] border border-line p-4">
      <p className="flex-1 text-[15px]">Delete {client.name}? Their briefs stay in My briefs, with no client. You can undo this for a few seconds afterwards.</p>
      <button className="btn !border-error !text-error" onClick={remove} disabled={busy === 'client'}><IconTrash className="size-4" />Delete</button>
      <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>Cancel</button>
    </div>}

    <p className="-mt-3 text-[14px] text-muted">Client details stay in your account. They are never sent to AI.</p>
    <section aria-label="Client details" className="card">
      {editing
        ? <ClientForm initial={toInput(client)} submitLabel="Save changes" busy={busy === 'client'} onSave={save} onCancel={() => setEditing(false)} idPrefix="edit-client" />
        : details.length
          ? <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[8rem_1fr]">{details.map(([k, v]) => <div key={k} className="contents"><dt className="text-[14px] text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
          : <p className="text-[15px] text-muted">No details yet. Press Edit to add an email, phone, company or notes.</p>}
    </section>

    <section aria-labelledby="client-briefs" className="space-y-3">
      <h2 id="client-briefs" className="text-[22px] font-semibold">Briefs</h2>
      <div className="card !p-2 sm:!p-3">
        {!briefs?.length
          ? <div className="space-y-3 p-4">
              <p className="font-medium">No briefs for {client.name} yet.</p>
              <p className="text-[15px] text-muted">Pick {client.name} when you save a brief, or move an existing brief here from My briefs.</p>
              <ArrowButton variant="primary" onClick={() => { startBriefFor(id); navigate('/app') }}>Start a brief for {client.name}</ArrowButton>
            </div>
          : <ul className="divide-y divide-line">{briefs.map(b => <li key={b.id} className="flex flex-wrap items-center gap-2 p-3">
              {renaming === b.id ? <div className="w-full"><RenameForm id={b.id} initial={b.title} onSave={t => rename(b.id, t)} onCancel={() => setRenaming(null)} /></div> : <>
              <div className="min-w-0 flex-[1_1_14rem]">
                <p className="truncate font-semibold">{b.title}</p>
                <p className="text-[14px] text-muted">{when(b.created_at)}{b.has_original ? ' · includes the original request' : ''}</p>
              </div>
              {b.status && <StatusPicker value={b.status} title={b.title} busy={busy === b.id} onChange={s => changeStatus(b, s)} />}
              <ArrowButton onClick={() => open(b)} disabled={busy === b.id} aria-label={`Open ${b.title}`}>{busy === b.id ? 'Opening…' : 'Open'}</ArrowButton>
              <button className="btn btn-sm" onClick={() => unlink(b)} disabled={busy === b.id} aria-label={`Remove ${b.title} from ${client.name}`}>Remove from client</button>
              <button className="btn !px-3" aria-label={`Duplicate ${b.title}`} title="Duplicate" onClick={() => duplicate(b)} disabled={busy === b.id}><IconCopy className="size-4" /></button>
              <button className="btn !px-3" aria-label={`Rename ${b.title}`} onClick={() => setRenaming(b.id)} disabled={busy === b.id}><IconPencil className="size-4" /></button>
              </>}
            </li>)}</ul>}
      </div>
    </section>
  </div>)
}
