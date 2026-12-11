import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowButton } from '../components/Arrow'
import { IconStar, IconTick, IconUsers, ProviderIcon } from '../components/Icons'
import { aiModels, aiStatus, bestModel, bestTeam, MAX_TEAM, modelName, PROVIDER_NAME, providerOf, scoreModel, useAiSettings, type AiMode, type AiStatus, type ModelInfo } from '../lib/ai'
import { navigate } from '../lib/router'
import { useToast } from '../lib/toast'

const MODES: { id: AiMode; title: string; text: string }[] = [
  { id: 'auto', title: 'Auto (recommended)', text: 'Uses the best connected model. If it is busy or fails, BriefReady switches to the next one.' },
  { id: 'choose', title: 'Choose a model', text: 'Pick the model for each job yourself. Backups still step in if your choice fails.' },
  { id: 'team', title: 'Team of models', text: `Up to ${MAX_TEAM} models review the same message side by side. You see how many agree on each suggestion.` },
]

function ModelSelect({ id, label, value, models, best, onChange }: { id: string; label: string; value: string | null; models: ModelInfo[]; best: string | null; onChange: (v: string | null) => void }) {
  return (
    <div>
      <label htmlFor={id} className="font-medium text-heading">{label}</label>
      <select id={id} className="field mt-2" value={value ?? ''} onChange={e => onChange(e.target.value || null)}>
        <option value="">Best available{best ? ` (${modelName(best)})` : ''}</option>
        {(['gemini', 'groq', 'openrouter'] as const).map(p => {
          const list = models.filter(m => m.provider === p)
          return list.length ? <optgroup key={p} label={PROVIDER_NAME[p]}>{list.map(m => <option key={m.id} value={m.id}>{m.id === best ? '★ ' : ''}{m.label}{m.id === best ? ' (best)' : ''}</option>)}</optgroup> : null
        })}
      </select>
    </div>
  )
}

export default function AiSettings() {
  const h1 = useRef<HTMLHeadingElement>(null)
  const notify = useToast()
  const [settings, save] = useAiSettings()
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [models, setModels] = useState<ModelInfo[] | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState('')
  const [loadError, setLoadError] = useState('')

  async function load() {
    setModels(null); setLoadError('')
    const st = await aiStatus(); setStatus(st)
    if (!st.enabled) { setModels([]); return }
    try { const r = await aiModels(); setModels(r.models); setErrors(r.errors) } catch (e) { setModels([]); setLoadError((e as Error).message) }
  }
  useEffect(() => { h1.current?.focus(); load() }, [])

  const bestReview = useMemo(() => (models ? bestModel(models, 'review') : null), [models])
  const bestPolish = useMemo(() => (models ? bestModel(models, 'polish') : null), [models])
  const team = settings.team.filter(t => models?.some(m => m.id === t))
  const shown = (models ?? []).filter(m => !filter || `${m.label} ${m.id}`.toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => scoreModel(b.id, 'review') - scoreModel(a.id, 'review') || a.label.localeCompare(b.label))

  function setMode(mode: AiMode) {
    const next = { ...settings, mode }
    if (mode === 'team' && !team.length && models) next.team = bestTeam(models)
    save(next)
  }
  function toggleTeam(id: string) {
    const has = settings.team.includes(id)
    if (!has && team.length >= MAX_TEAM) return notify(`A team can have up to ${MAX_TEAM} models`)
    save({ ...settings, team: has ? settings.team.filter(t => t !== id) : [...team, id] })
  }
  function useBest() {
    if (!models) return
    save({ ...settings, review: bestReview, polish: bestPolish, team: bestTeam(models) })
    notify('Using the suggested best models')
  }

  return (
    <div className="wrap max-w-[960px] space-y-12 py-12 sm:py-16">
      <div>
        <p className="eyebrow">Settings</p>
        <h1 ref={h1} tabIndex={-1} className="mt-3 text-[44px] outline-none sm:text-[56px]">AI models</h1>
        <p className="mt-3 max-w-[40rem] text-[17px] text-muted">Choose which free AI models help with the review and the client message. The main check never needs AI. These choices are saved in this browser only.</p>
      </div>

      {/* Providers */}
      <section aria-labelledby="prov-title" className="space-y-4">
        <h2 id="prov-title" className="border-b border-heading pb-3 text-[30px]">Providers</h2>
        {!status ? <div className="skeleton h-24 rounded-[16px]" aria-busy="true" /> :
          <ul className="grid gap-4 md:grid-cols-3">{status.providers.map(p => (
            <li key={p.id} className="flex gap-3 rounded-[16px] border border-line bg-surface p-4">
              <ProviderIcon provider={p.id} />
              <div className="min-w-0">
                <p className="font-semibold text-heading">{p.name}</p>
                {p.connected
                  ? <p className="quiet-label mt-1"><IconTick className="size-3.5 text-accent" />Connected</p>
                  : <p className="mt-1 text-[14px] text-muted">Not connected. Add <code className="text-ink">{p.keyVar}</code> on the server. <a className="link text-[14px]" href={p.signup} target="_blank" rel="noreferrer">Get a free key<span className="sr-only"> (opens in a new tab)</span></a></p>}
                {errors[p.id] && <p className="mt-1 text-[14px] text-error">{errors[p.id]}</p>}
              </div>
            </li>
          ))}</ul>}
        {status && !status.enabled && <p className="text-[15px]">No AI provider is connected yet, so AI assist is off. Everything else works. The README explains how to add a key.</p>}
      </section>

      {status?.enabled && <>
        {/* Mode */}
        <section aria-labelledby="mode-title" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-heading pb-3">
            <h2 id="mode-title" className="text-[30px]">How AI is used</h2>
            <button type="button" className="btn btn-accent btn-sm" onClick={useBest} disabled={!models?.length}><IconStar className="size-4" />Use best suggestions</button>
          </div>
          <fieldset>
            <legend className="sr-only">AI mode</legend>
            <div className="grid gap-3 md:grid-cols-3">{MODES.map(m => (
              <label key={m.id} className={`flex cursor-pointer gap-3 rounded-[16px] border bg-surface p-4 ${settings.mode === m.id ? 'border-heading' : 'border-line hover:border-accent'}`}>
                <input type="radio" name="ai-mode" className="mt-1 size-5 shrink-0 accent-[var(--color-primary)]" checked={settings.mode === m.id} onChange={() => setMode(m.id)} />
                <span><span className="block font-semibold text-heading">{m.id === 'team' && <IconUsers className="mr-1.5 inline size-4" />}{m.title}</span><span className="mt-1 block text-[14px] text-muted">{m.text}</span></span>
              </label>
            ))}</div>
          </fieldset>

          {settings.mode === 'choose' && models && <div className="grid gap-6 md:grid-cols-2">
            <ModelSelect id="pick-review" label="Second opinion on Review" value={settings.review} models={models} best={bestReview} onChange={v => save({ ...settings, review: v })} />
            <ModelSelect id="pick-polish" label="Polishing the client message" value={settings.polish} models={models} best={bestPolish} onChange={v => save({ ...settings, polish: v })} />
          </div>}

          {settings.mode === 'team' && <div className="space-y-3 rounded-[16px] border border-line bg-surface p-4">
            <p className="text-[15px]"><b className="font-semibold text-heading">Team ({team.length} of {MAX_TEAM}):</b> {team.length ? team.map(t => `${modelName(t)} (${PROVIDER_NAME[providerOf(t)]})`).join(', ') : 'none yet. Tick models in the list below, or use the best suggestions.'}</p>
            <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={settings.agreeOnly} onChange={e => save({ ...settings, agreeOnly: e.target.checked })} />Only show suggestions most of the team agrees on</label>
            <p className="text-[14px] text-muted">Models from different providers make the best team: they make different mistakes, so agreement means more. Polishing the message uses the single best model.</p>
          </div>}
        </section>

        {/* Model list */}
        <section aria-labelledby="list-title" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-heading pb-3">
            <h2 id="list-title" className="text-[30px]">Free models available <span className="font-sans text-[16px] font-normal text-muted">({models?.length ?? '…'})</span></h2>
            <button type="button" className="btn btn-sm" onClick={load}>Refresh list</button>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label htmlFor="model-filter" className="sr-only">Filter models</label>
            <input id="model-filter" className="field max-w-sm" placeholder="Filter, e.g. llama, flash, gemma" value={filter} onChange={e => setFilter(e.target.value)} />
            <p className="text-[14px] text-muted">Live from each connected provider. Only free models are listed.</p>
          </div>
          {loadError && <p role="alert" className="text-error">{loadError}</p>}
          {models === null ? <div className="space-y-2" aria-busy="true"><div className="skeleton h-14 rounded-[16px]" /><div className="skeleton h-14 rounded-[16px]" /></div>
            : <ul className="divide-y divide-line border-y border-line">{shown.map(m => {
                const inTeam = team.includes(m.id)
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-4 py-3">
                    <ProviderIcon provider={m.provider} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-heading">{m.label}</p>
                      <p className="truncate text-[13px] text-muted">{PROVIDER_NAME[m.provider]} · {modelName(m.id)}{m.context ? ` · ${Math.round(m.context / 1000)}k context` : ''}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {m.id === bestReview && <span className="quiet-label"><IconStar className="size-3.5 text-accent" />Best for review</span>}
                      {m.id === bestPolish && <span className="quiet-label"><IconStar className="size-3.5 text-accent" />Best for writing</span>}
                      {settings.mode === 'choose' && <>
                        <button type="button" className="btn btn-sm" aria-pressed={settings.review === m.id} onClick={() => save({ ...settings, review: settings.review === m.id ? null : m.id })}>{settings.review === m.id ? '✓ Review' : 'Use for review'}</button>
                        <button type="button" className="btn btn-sm" aria-pressed={settings.polish === m.id} onClick={() => save({ ...settings, polish: settings.polish === m.id ? null : m.id })}>{settings.polish === m.id ? '✓ Writing' : 'Use for writing'}</button>
                      </>}
                      {settings.mode === 'team' && <button type="button" className="btn btn-sm" aria-pressed={inTeam} onClick={() => toggleTeam(m.id)}>{inTeam ? '✓ In team' : 'Add to team'}</button>}
                    </div>
                  </li>
                )
              })}</ul>}
          {models && !shown.length && <p className="text-muted">No models match “{filter}”.</p>}
        </section>
      </>}

      <section aria-labelledby="ai-privacy" className="border-l-2 border-accent bg-surface p-5">
        <h2 id="ai-privacy" className="text-[24px]">What is sent</h2>
        <p className="mt-2 text-[15px] text-muted">Nothing goes to any AI until you press an AI button. The client’s message (for a second opinion) or your questions (for polishing) then go to the chosen provider through our server, which holds the keys and stores nothing. Every quote an AI returns is checked against the message before you see it. Free tiers may let the provider use what you send to improve its models, so check their terms before using real client messages.</p>
      </section>

      <ArrowButton variant="primary" next onClick={() => navigate('/app')}>Back to the tool</ArrowButton>
    </div>
  )
}
