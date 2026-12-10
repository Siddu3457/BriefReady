import { ArrowButton, Chevron, useIdle } from './Arrow'
import { IconTick } from './Icons'

// Paste → Review → Brief → Ask → Update. The current step is a black pill; steps already visited show a tick
// and can be clicked to go back; the rest are space gray.
export function Stepper({ names, step, reached, onGo }: { names: string[]; step: number; reached: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Progress" className="print:hidden">
      <ol className="flex flex-wrap items-center gap-x-0.5 gap-y-1 sm:gap-x-1">
        {names.map((n, i) => (
          <li key={n} className="flex items-center gap-0.5 sm:gap-1">
            {i > 0 && <Chevron className="size-3.5 text-muted sm:size-4" />}
            {i === step
              ? <span aria-current="step" className="inline-flex min-h-11 items-center rounded-full bg-ink px-3 text-[13px] sm:text-[14px] font-semibold text-paper sm:px-3.5">{n}</span>
              : i <= reached
                ? <button type="button" onClick={() => onGo(i)} className="inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-1.5 sm:px-2 text-[13px] sm:text-[14px] font-medium text-ink hover:bg-raised sm:px-3">
                    <IconTick className="size-3.5 sm:size-4" />{n}<span className="sr-only"> (done, go back)</span>
                  </button>
                : <span className="inline-flex min-h-11 items-center px-1.5 sm:px-2 text-[13px] sm:text-[14px] text-muted sm:px-3">{n}<span className="sr-only"> (not started)</span></span>}
          </li>
        ))}
      </ol>
    </nav>
  )
}

// The sticky bar at the bottom of every result screen: the main way forward.
export function NextBar({ onBack, next, nextName, onNext }: { onBack: () => void; next?: string; nextName?: string; onNext?: () => void }) {
  const idle = useIdle(3000)
  return (
    <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-canvas/90 backdrop-blur-md print:hidden ${idle ? 'idle' : ''}`}>
      <div className="wrap flex min-h-[72px] items-center justify-between gap-3 py-3">
        <ArrowButton back variant="ghost" onClick={onBack}>Back</ArrowButton>
        {next && onNext && <div className="flex items-center gap-3">
          {nextName && <span className="hidden text-sm text-muted sm:inline">Next: {nextName}</span>}
          <ArrowButton variant="primary" next onClick={onNext} className="min-h-12 px-5 text-base sm:px-6">{next}</ArrowButton>
        </div>}
      </div>
    </div>
  )
}
