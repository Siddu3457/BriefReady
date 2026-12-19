import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowButton } from '../components/Arrow'
import { IconCopy, IconPencil, IconTrash, IconX } from '../components/Icons'
import { isDemoEmail } from '../lib/demoAccount'
import { useAuth, deleteAccount, confirmWordOk, DELETE_WORD } from '../lib/auth'
import Select from '../components/Select'
import RenameForm from '../components/RenameForm'
import StatusPicker from '../components/StatusPicker'
import { BRIEF_STATUSES, deleteBrief, duplicateBrief, getBrief, listBriefs, renameBrief, setBriefClient, setBriefStatus, StatusNotSetUp, type BriefStatus, type BriefSummary } from '../lib/briefs'
import { listClients, type Client } from '../lib/clients'
import { filterBriefs } from '../lib/clientList'
import { navigate, rememberReturn } from '../lib/router'
import { loadWork } from '../lib/snapshot'
import { useToast } from '../lib/toast'
import { authMessage } from '../lib/validate'

const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function Account() {
  const { configured, ready, user } = useAuth()
  const notify = useToast()
  const h = useRef<HTMLHeadingElement>(null)
  const [rows, setRows] = useState<BriefSummary[] | null>(null)
  const [error, setError] = useState('')
  // Set when the list itself could not be loaded: show the error and a retry, not "No saved briefs yet".
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [renaming, setRenaming] = useState<{ id: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [proof, setProof] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const deleting = useRef(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<BriefStatus | 'all'>('all')
  // Ids being duplicated right now. A ref, so a fast second click is ignored before React re-renders.
  const copying = useRef(new Set<string>())
  // null: clients are not available (not loaded, or the database lacks the clients update). Briefs still work.
  const [clients, setClients] = useState<Client[] | null>(null)

  useEffect(() => { h.current?.focus() }, [ready, user])
  useEffect(() => {
    if (!user) return
    setRows(null); setError(''); setLoadFailed(false)
    listBriefs().then(setRows).catch(e => { setRows([]); setLoadFailed(true); setError(`Could not load your briefs. ${authMessage(e)}`) })
    listClients().then(setClients).catch(() => setClients(null))
  }, [user, attempt])

  const shown = rows ? filterBriefs(rows, query, clients, statusFilter) : []
  const frame = (children: ReactNode) => <div className="narrow py-10 sm:py-14">{children}</div>

  if (!configured) return frame(<div className="card space-y-4">
    <h1 ref={h} tabIndex={-1} className="text-[28px] font-semibold tracking-[-0.02em] outline-none">Accounts are not set up yet</h1>
    <p className="text-muted">Everything works without an account. Your work stays in this browser.</p>
    <ArrowButton variant="primary" onClick={() => navigate('/')}>Continue as guest</ArrowButton>
  </div>)
  if (!ready) return frame(<div className="card space-y-3" aria-busy="true"><div className="skeleton h-8 w-48 rounded-[10px]" /><div className="skeleton h-16 rounded-[16px]" /><div className="skeleton h-16 rounded-[16px]" /></div>)
  if (!user) return frame(<div className="card space-y-4">
    <h1 ref={h} tabIndex={-1} className="text-[28px] font-semibold tracking-[-0.02em] outline-none">Sign in to see your briefs</h1>
    <p className="text-muted">Saved briefs live in your account. Checking a request never needs one.</p>
    <div className="flex flex-wrap gap-2">
      <ArrowButton variant="primary" onClick={() => { rememberReturn('/account'); navigate('/login') }}>Sign in</ArrowButton>
      <ArrowButton variant="ghost" onClick={() => navigate('/')}>Continue as guest</ArrowButton>
    </div>
  </div>)

  async function open(id: string) {
    setBusy(id)
    try { const b = await getBrief(id); loadWork(b.brief, b.original_text ?? '', 2, { title: b.title, clientId: b.client_id, id: b.id }); navigate('/app') }
    catch (e) { setError(`Could not open that brief. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function rename(id: string, raw: string) {
    const title = await renameBrief(id, raw)
    setRows(r => r?.map(x => x.id === id ? { ...x, title } : x) ?? r); setRenaming(null); notify('Renamed')
  }
  async function remove(id: string) {
    setBusy(id)
    try { await deleteBrief(id); setRows(r => r?.filter(x => x.id !== id) ?? r); setConfirmDelete(null); notify('Brief deleted'); h.current?.focus() }
    catch (e) { setError(`Could not delete. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function move(r: BriefSummary, clientId: string | null) {
    setBusy(r.id)
    try {
      await setBriefClient(r.id, clientId)
      setRows(x => x?.map(b => b.id === r.id ? { ...b, client_id: clientId } : b) ?? x)
      const name = clients?.find(c => c.id === clientId)?.name
      notify(name ? `Moved “${r.title}” to ${name}` : `“${r.title}” has no client now`)
    } catch (e) { setError(`Could not change the client. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function changeStatus(r: BriefSummary, status: BriefStatus) {
    setBusy(r.id)
    try {
      await setBriefStatus(r.id, status)
      setRows(x => x?.map(b => b.id === r.id ? { ...b, status } : b) ?? x)
      notify(`“${r.title}” is now ${BRIEF_STATUSES.find(s => s.value === status)?.label}`)
    } catch (e) { setError(e instanceof StatusNotSetUp ? e.message : `Could not change the status. ${authMessage(e)}`) } finally { setBusy('') }
  }
  async function duplicate(r: BriefSummary) {
    if (copying.current.has(r.id)) return
    copying.current.add(r.id); setBusy(r.id); setError('')
    try {
      const copy = await duplicateBrief(r.id)
      setRows(x => x ? [copy, ...x] : x)
      notify(`Copied as “${copy.title}”`)
    } catch (e) { setError(`Could not duplicate “${r.title}”. ${authMessage(e)}`) }
    finally { copying.current.delete(r.id); setBusy('') }
  }
  const hasStatus = !!rows?.some(r => r.status)
  const filtering = !!query.trim() || statusFilter !== 'all'
  const statusLabel = BRIEF_STATUSES.find(s => s.value === statusFilter)?.label
  const proofValid = user.hasPassword ? proof.length > 0 : confirmWordOk(proof)
  function closeDelete() { setLeaving(false); setProof(''); setDeleteError('') }
  async function removeAccount() {
    // A ref, so a fast second click is ignored before React re-renders.
    if (deleting.current || !proofValid) return
    deleting.current = true; setBusy('account'); setDeleteError('')
    try { await deleteAccount(user!, proof); notify('Your account, saved briefs and clients were deleted'); navigate('/') }
    catch (e) { setDeleteError(`Could not delete your account. ${authMessage(e)}`); setProof('') }
    finally { deleting.current = false; setBusy('') }
  }

  return frame(<div className="space-y-6">
    <div>
      <h1 ref={h} tabIndex={-1} className="text-[32px] font-semibold tracking-[-0.02em] outline-none">My briefs</h1>
      <p className="mt-1 text-muted">Signed in as {user.email}{clients && <> · <a href="#/clients" className="underline underline-offset-4">Clients</a></>}</p>
    </div>
    {error && <p role="alert" className="rounded-[16px] border border-error bg-surface p-3 text-[15px] font-medium text-error">{error}</p>}

    <section aria-label="Saved briefs" className="card !p-2 sm:!p-3">
      {rows === null
        ? <div aria-busy="true" className="space-y-2 p-2"><div className="skeleton h-14 rounded-[16px]" /><div className="skeleton h-14 rounded-[16px]" /></div>
        : loadFailed
          ? <div className="space-y-3 p-4">
              <p className="font-medium">Your briefs could not be loaded.</p>
              <button className="btn" onClick={() => setAttempt(a => a + 1)}>Try again</button>
            </div>
        : rows.length === 0
          ? <div className="space-y-3 p-4">
              <p className="font-medium">No briefs yet. Paste a client message to start.</p>
              <p className="text-[15px] text-muted">Check a request, then press “Save to my account” on the Brief screen. It will show up here.</p>
              <ArrowButton variant="primary" onClick={() => navigate('/app')}>Paste a client message</ArrowButton>
            </div>
          : <>
            <div className="flex flex-wrap items-center gap-2 p-2">
              <label htmlFor="brief-search" className="sr-only">Search briefs</label>
              <div className="relative min-w-0 flex-[1_1_14rem]">
                <input id="brief-search" type="search" className="field w-full !pr-10 [&::-webkit-search-cancel-button]:hidden" placeholder="Search by brief, client or status" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery('') }} maxLength={120} autoComplete="off" />
                {query && <button type="button" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-side" aria-label="Clear search" onClick={() => { setQuery(''); document.getElementById('brief-search')?.focus() }}><IconX className="size-4" /></button>}
              </div>
              {hasStatus && <Select aria-label="Filter by status" variant="pill" size="sm" value={statusFilter} onChange={v => setStatusFilter(v as BriefStatus | 'all')}
                options={[{ value: 'all', label: 'All statuses' }, ...BRIEF_STATUSES.map(s => ({ value: s.value, label: s.label }))]} />}
            </div>
            {shown.length === 0
              ? <p role="status" className="p-4 text-[15px] text-muted">{query.trim() ? <>No briefs match “{query.trim()}”{statusFilter !== 'all' && <> with status {statusLabel}</>}.</> : <>No {statusLabel} briefs yet.</>}{' '}<button type="button" className="underline underline-offset-4" onClick={() => { setQuery(''); setStatusFilter('all') }}>{statusFilter !== 'all' && query.trim() ? 'Clear search and filter' : query.trim() ? 'Clear search' : 'Show all briefs'}</button></p>
              : <ul className="divide-y divide-line">{shown.map(r => <li key={r.id} className="p-3">
              {renaming?.id === r.id
                ? <RenameForm id={r.id} initial={r.title} onSave={t => rename(r.id, t)} onCancel={() => setRenaming(null)} />
                : confirmDelete === r.id
                  ? <div className="flex flex-wrap items-center gap-2">
                      <p className="flex-1 text-[15px]">Delete “{r.title}”? This can’t be undone.</p>
                      <button className="btn !border-error !text-error" onClick={() => remove(r.id)} disabled={busy === r.id}><IconTrash className="size-4" />Delete</button>
                      <button className="btn btn-ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
                    </div>
                  : <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-0 flex-[1_1_14rem]">
                        <p className="truncate font-semibold">{r.title}</p>
                        <p className="text-[14px] text-muted">{when(r.created_at)}{r.has_original ? ' · includes the original request' : ''}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {r.status && <StatusPicker value={r.status} title={r.title} busy={busy === r.id} onChange={s => changeStatus(r, s)} />}
                        {clients && <>
                          <label htmlFor={`c-${r.id}`} className="sr-only">Client for {r.title}</label>
                          <Select id={`c-${r.id}`} variant="pill" size="sm" className="max-w-[13rem]" value={r.client_id ?? ''} disabled={busy === r.id}
                            options={[{ value: '', label: 'No client' }, ...clients.map(c => ({ value: c.id, label: c.name }))]}
                            onChange={v => move(r, v || null)} />
                        </>}
                        <ArrowButton onClick={() => open(r.id)} disabled={busy === r.id} aria-label={`Open ${r.title}`}>{busy === r.id ? 'Opening…' : 'Open'}</ArrowButton>
                        <button className="btn !px-3" aria-label={`Duplicate ${r.title}`} title="Duplicate" onClick={() => duplicate(r)} disabled={busy === r.id}><IconCopy className="size-4" /></button>
                        <button className="btn !px-3" aria-label={`Rename ${r.title}`} onClick={() => setRenaming({ id: r.id })}><IconPencil className="size-4" /></button>
                        <button className="btn !px-3" aria-label={`Delete ${r.title}`} onClick={() => setConfirmDelete(r.id)}><IconTrash className="size-4" /></button>
                      </div>
                    </div>}
            </li>)}</ul>}
          </>}
    </section>

    {!isDemoEmail(user.email) && <section aria-labelledby="danger" className="rounded-[16px] border border-line p-5 sm:p-6">
      <h2 id="danger" className="text-lg font-semibold">Delete my account and all data</h2>
      <p className="mt-1 text-[15px] text-muted">Removes your sign-in, every saved brief and every client from our database. This can’t be undone.</p>
      {leaving
        ? <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); removeAccount() }}>
            <p className="text-[15px]">This permanently deletes your sign-in, <strong>all your saved briefs</strong> and <strong>all your clients</strong>. There is no way to get them back.</p>
            <label htmlFor="delete-proof" className="block text-[15px] font-medium">{user.hasPassword ? 'Enter your current password to confirm' : `Type ${DELETE_WORD} to confirm`}</label>
            <input id="delete-proof" className="field w-full max-w-sm" autoFocus autoComplete={user.hasPassword ? 'current-password' : 'off'}
              type={user.hasPassword ? 'password' : 'text'} value={proof} onChange={e => { setProof(e.target.value); setDeleteError('') }}
              aria-invalid={!!deleteError} aria-describedby={deleteError ? 'delete-error' : undefined} disabled={busy === 'account'} />
            {deleteError && <p id="delete-error" role="alert" className="text-[15px] font-medium text-error">{deleteError}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn !border-error !text-error" disabled={busy === 'account' || !proofValid}>{busy === 'account' ? 'Deleting…' : 'Yes, delete everything'}</button>
              <button type="button" className="btn btn-ghost" onClick={closeDelete} disabled={busy === 'account'}>Cancel</button>
            </div>
          </form>
        : <button className="btn mt-3" onClick={() => setLeaving(true)}>Delete my account…</button>}
    </section>}
  </div>)
}
