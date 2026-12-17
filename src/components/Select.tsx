import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

export type SelectOption = { value: string; label: string; group?: string; note?: string }

type Props = {
  id?: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  disabled?: boolean
  /** Use when there is no visible <label htmlFor={id}>. */
  'aria-label'?: string
  /** "field" matches text inputs (full width, form style). "pill" matches .btn pills in toolbars and lists. */
  variant?: 'field' | 'pill'
  size?: 'sm' | 'md'
  className?: string
}

// A drop-down that looks like the rest of BriefReady in both themes, instead of the browser's own list.
// It follows the WAI-ARIA "select-only combobox" pattern: a button with role="combobox" opens a role="listbox".
// Keyboard: Enter, Space, Alt+Down or the arrow keys open it. Up, Down, Home, End and typed letters move.
// Enter, Space or Tab choose. Escape closes without changing anything. Focus never leaves the button.
export default function Select({ id, value, options, onChange, disabled, variant = 'field', size = 'md', className = '', ...rest }: Props) {
  const auto = useId()
  const base = id ?? `sel-${auto.replace(/:/g, '')}`
  const listId = `${base}-list`
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [up, setUp] = useState(false)
  const [labelText, setLabelText] = useState('')
  // The list needs a name too. Borrow the visible <label for=…> text when there is one.
  useEffect(() => { setLabelText(btn.current?.labels?.[0]?.textContent?.trim() ?? '') }, [])

  const selected = Math.max(0, options.findIndex(o => o.value === value))
  const current = options[selected]
  const optId = (i: number) => `${base}-opt-${i}`

  function show(at = selected) {
    if (disabled) return
    setActive(at)
    setOpen(true)
  }
  function choose(i: number) {
    const o = options[i]
    setOpen(false)
    if (o && o.value !== value) onChange(o.value)
  }

  // Open upwards when there is not enough room below (for example the last row on a phone).
  useLayoutEffect(() => {
    if (!open || !btn.current || !list.current) return
    const r = btn.current.getBoundingClientRect()
    const need = Math.min(list.current.scrollHeight, 288) + 12
    setUp(window.innerHeight - r.bottom < need && r.top > window.innerHeight - r.bottom)
  }, [open])

  // Keep the highlighted option in view.
  useEffect(() => {
    if (!open) return
    document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  // A click or tap anywhere else closes the menu.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  function findByLetter(key: string) {
    const now = Date.now()
    const t = typed.current
    t.text = (now - t.at > 700 ? '' : t.text) + key.toLowerCase()
    t.at = now
    const start = open ? active : selected
    const order = [...options.keys()].map(k => (start + (t.text.length === 1 ? 1 : 0) + k) % options.length)
    return order.find(i => options[i].label.toLowerCase().replace(/^★\s*/, '').startsWith(t.text))
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return
    const last = options.length - 1
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        show(e.key === 'ArrowUp' && !e.altKey ? Math.max(0, selected - 1) : e.key === 'ArrowDown' && !e.altKey ? Math.min(last, selected + 1) : selected)
      } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); show(e.key === 'Home' ? 0 : last) }
      else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
        const i = findByLetter(e.key); if (i !== undefined) { e.preventDefault(); show(i) }
      }
      return
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (e.altKey) choose(active); else setActive(a => Math.min(last, a + 1)); break
      case 'ArrowUp': e.preventDefault(); if (e.altKey) choose(active); else setActive(a => Math.max(0, a - 1)); break
      case 'Home': e.preventDefault(); setActive(0); break
      case 'End': e.preventDefault(); setActive(last); break
      case 'PageDown': e.preventDefault(); setActive(a => Math.min(last, a + 8)); break
      case 'PageUp': e.preventDefault(); setActive(a => Math.max(0, a - 8)); break
      case 'Enter': case ' ': e.preventDefault(); choose(active); break
      case 'Tab': choose(active); break
      case 'Escape': e.preventDefault(); e.stopPropagation(); setOpen(false); break
      default:
        if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
          const i = findByLetter(e.key); if (i !== undefined) { e.preventDefault(); setActive(i) }
        }
    }
  }

  const trigger = variant === 'pill'
    ? `select-pill ${size === 'sm' ? 'min-h-9 pl-4 pr-3 text-sm' : 'min-h-11 pl-5 pr-4 text-[15px]'}`
    : 'select-field'

  return (
    <div ref={wrap} className={`relative ${variant === 'field' ? 'w-full' : 'inline-flex max-w-full'} ${className}`}>
      <button ref={btn} id={id} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId}
        aria-activedescendant={open ? optId(active) : undefined} aria-label={rest['aria-label']} disabled={disabled}
        data-open={open || undefined}
        className={`select-trigger ${trigger}`}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey} onBlur={e => { if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false) }}>
        <span className="min-w-0 flex-1 truncate text-left">{current?.label ?? ''}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" className="select-chevron size-4 shrink-0"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <ul ref={list} id={listId} role="listbox" tabIndex={-1} aria-label={rest['aria-label'] ?? (labelText || undefined)}
        hidden={!open} className={`select-menu ${up ? 'bottom-full mb-2 origin-bottom' : 'top-full mt-2 origin-top'}`}
        onMouseDown={e => e.preventDefault() /* keep focus on the button */}>
        {options.map((o, i) => {
          const head = o.group && o.group !== options[i - 1]?.group
          return [
            head && <li key={`g-${o.group}-${i}`} role="presentation" aria-hidden="true" className="select-group">{o.group}</li>,
            <li key={o.value} id={optId(i)} role="option" aria-selected={i === selected}
              data-active={i === active || undefined} className="select-option"
              onPointerMove={() => setActive(i)} onClick={() => choose(i)}>
              <span className="min-w-0 flex-1 truncate">{o.label}{o.note && <span className="ml-1 text-muted">{o.note}</span>}</span>
              {i === selected && <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0 text-accent"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </li>,
          ]
        })}
      </ul>
    </div>
  )
}
