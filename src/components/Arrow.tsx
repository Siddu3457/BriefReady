import { forwardRef, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

// One arrow for the whole product. Always decorative: the button or link next to it carries the words.
export function Arrow({ dir = 'right', next = false, className = 'size-[18px]' }: { dir?: 'right' | 'left'; next?: boolean; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      className={`arrow arrow-${dir} ${next ? 'arrow-next' : ''} shrink-0 ${className}`}>
      {dir === 'right' ? <path d="M4 10h12M11 5l5 5-5 5" /> : <path d="M16 10H4M9 5l-5 5 5 5" />}
    </svg>
  )
}

export function Chevron({ className = 'size-4' }: { className?: string }) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}><path d="m8 5 5 5-5 5" /></svg>
}

type ArrowButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'accent' | 'ghost'; back?: boolean; next?: boolean; children: ReactNode }

// Forward buttons end with →, Back buttons start with ←. The arrow slides 4px on hover (not under reduced motion).
export const ArrowButton = forwardRef<HTMLButtonElement, ArrowButtonProps>(function ArrowButton({ variant = 'secondary', back = false, next = false, className = '', children, ...rest }, ref) {
  const v = variant === 'primary' ? 'btn-primary' : variant === 'accent' ? 'btn-accent' : variant === 'ghost' ? 'btn-ghost' : ''
  return (
    <button ref={ref} type="button" {...rest} className={`btn group ${v} ${className}`}>
      {back && <Arrow dir="left" />}{children}{!back && <Arrow next={next} />}
    </button>
  )
})

// True after `ms` without pointer or key activity. Drives the soft pulse on the single next-action arrow.
export function useIdle(ms = 3000) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let t = setTimeout(() => setIdle(true), ms)
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), ms) }
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const
    events.forEach(e => window.addEventListener(e, wake, { passive: true }))
    return () => { clearTimeout(t); events.forEach(e => window.removeEventListener(e, wake)) }
  }, [ms])
  return idle
}

// Hand-drawn guide arrows for a first visit: "1. Paste" points at the box, "2. Check" at the button.
// Static drawings; the draw-in animation is switched off for reduced motion.
export function GuideArrow({ label, flip = false, className = '' }: { label: string; flip?: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none flex flex-col items-center text-heading ${className}`}>
      <span className="serif mb-1 rotate-[-4deg] text-[20px] italic">{label}</span>
      <svg viewBox="0 0 90 70" className="h-20 w-24" fill="none" stroke="var(--color-accent)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"
        style={flip ? { transform: 'scaleX(-1)' } : undefined}>
        <path className="guide-path" d="M10 6c4 22 22 44 62 50" />
        <path className="guide-path" d="M62 46l11 10-14 5" />
      </svg>
    </div>
  )
}
