import { useEffect, useRef, useState } from 'react'

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Last value shown under each id, so switching steps (which remounts these) does not replay the count from 0.
const lastShown = new Map<string, number>()

// Animates a number towards `target`, starting from what was last shown under the same id. Jumps straight there
// for reduced motion, and a timer makes sure the final value lands even if the browser pauses animation frames.
export function useCountUp(target: number, id: string, ms = 700): number {
  const [value, setValue] = useState(() => (reducedMotion() ? target : lastShown.get(id) ?? 0))
  const current = useRef(value)
  useEffect(() => {
    lastShown.set(id, target)
    const start = current.current
    if (reducedMotion() || start === target) { current.current = target; setValue(target); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms)
      const v = Math.round(start + (target - start) * (1 - Math.pow(1 - p, 3)))
      current.current = v; setValue(v)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const done = setTimeout(() => { current.current = target; setValue(target) }, ms + 60)
    return () => { cancelAnimationFrame(raf); clearTimeout(done) }
  }, [target, ms, id])
  return value
}

export function CountUp({ value, id }: { value: number; id: string }) {
  return <>{useCountUp(value, id)}</>
}

// Colours chosen so the arc keeps at least 3:1 against the track background in both themes.
const tone = (ratio: number) =>
  ratio >= 0.7 ? 'text-emerald-600 dark:text-emerald-400' : ratio >= 0.35 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'

export function Meter({ done, total, id, label = 'Brief completeness' }: { done: number; total: number; id: string; label?: string }) {
  const shown = useCountUp(done, id)
  const ratio = total ? done / total : 0
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-4">
      <div className="relative size-16 shrink-0">
        <svg aria-hidden="true" viewBox="0 0 64 64" className="size-16 -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" className="stroke-slate-200 dark:stroke-slate-700" />
          <circle cx="32" cy="32" r={r} fill="none" strokeWidth="7" strokeLinecap="round" stroke="currentColor"
            strokeDasharray={c} strokeDashoffset={c * (1 - ratio)} className={`meter-arc ${tone(ratio)}`} />
        </svg>
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-sm font-bold">{Math.round(ratio * 100)}%</span>
      </div>
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-sm"><b className="text-2xl tabular-nums">{shown}</b> of {total} key decisions confirmed</p>
      </div>
    </div>
  )
}
