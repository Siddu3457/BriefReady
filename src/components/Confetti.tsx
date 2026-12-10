import { useMemo } from 'react'

const COLOURS = ['#f59e0b', '#fbbf24', '#10b981', '#34d399', '#38bdf8', '#f472b6', '#a78bfa']

// A short burst of falling paper when every key decision is confirmed. Purely decorative:
// hidden from screen readers (a toast announces the same moment) and skipped for reduced motion.
export default function Confetti({ burst }: { burst: number }) {
  const pieces = useMemo(() => Array.from({ length: 80 }, (_, i) => ({
    i,
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    duration: 1.8 + Math.random() * 1.4,
    drift: (Math.random() - 0.5) * 160,
    spin: (Math.random() - 0.5) * 900,
    size: 6 + Math.random() * 6,
    colour: COLOURS[i % COLOURS.length],
    round: Math.random() < 0.3,
  })), [burst])
  if (!burst || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden print:hidden">
      {pieces.map(p => (
        <span key={`${burst}-${p.i}`} className="confetti" style={{
          left: `${p.left}%`, width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.colour,
          borderRadius: p.round ? '50%' : '2px', animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s`,
          ['--drift' as string]: `${p.drift}px`, ['--spin' as string]: `${p.spin}deg`,
        }} />
      ))}
    </div>
  )
}
