import { useEffect, useRef } from 'react'
import { PRIVACY, TERMS, UPDATED, parseInline } from '../legal/content'

function Inline({ text }: { text: string }) {
  return <>{parseInline(text).map((p, i) => p.href
    ? <a key={i} href={p.href} className="link" {...(/^https?:/.test(p.href) ? { target: '_blank', rel: 'noreferrer' } : {})}>{p.text}</a>
    : <span key={i}>{p.text}</span>)}</>
}

// Privacy Policy and Terms of Use. Open to everyone, signed in or not. The words live in src/legal/content.ts.
export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  const doc = kind === 'privacy' ? PRIVACY : TERMS
  const h1 = useRef<HTMLHeadingElement>(null)
  useEffect(() => { document.title = `${doc.title} · BriefReady`; return () => { document.title = 'BriefReady' } }, [doc.title])
  useEffect(() => { h1.current?.focus({ preventScroll: true }) }, [kind])
  const other = kind === 'privacy' ? ['#/terms', 'Terms of Use'] : ['#/privacy', 'Privacy Policy']
  return (
    <article className="wrap max-w-[760px] py-12 sm:py-16">
      <p className="eyebrow">BriefReady</p>
      <h1 ref={h1} tabIndex={-1} className="mt-4 text-[40px] font-semibold outline-none sm:text-[52px]">{doc.title}</h1>
      <p className="mt-3 text-[15px] text-muted">Last updated {UPDATED} · <a href={other[0]} className="link">{other[1]}</a></p>
      <p className="mt-8 text-[17px]"><Inline text={doc.intro} /></p>
      {doc.sections.map(s => (
        <section key={s.heading} className="mt-10">
          <h2 className="text-[24px]">{s.heading}</h2>
          {s.blocks.map((b, i) => Array.isArray(b)
            ? <ul key={i} className="mt-3 list-disc space-y-2 pl-6 text-[17px]">{b.map(li => <li key={li}><Inline text={li} /></li>)}</ul>
            : <p key={i} className="mt-3 text-[17px]"><Inline text={b} /></p>)}
        </section>
      ))}
    </article>
  )
}

// Small "Privacy · Terms" links for footers and sign-in screens.
export function LegalLinks({ className = '' }: { className?: string }) {
  return <span className={className}><a href="#/privacy" className="hover:text-heading hover:underline">Privacy</a>{' · '}<a href="#/terms" className="hover:text-heading hover:underline">Terms</a></span>
}
