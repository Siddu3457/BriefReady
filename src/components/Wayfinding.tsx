import { ArrowButton, useIdle } from './Arrow'
import { IconTick } from './Icons'

// A slim, numbered step indicator. The current step is black with an indigo rule under it; visited steps show a tick
// and can be clicked to go back; later steps are muted.
export function Stepper({ names, step, reached, onGo }: { names: string[]; step: number; reached: number; onGo: (i: number) => void }) {
  return (
    <nav aria-label="Progress" className="print:hidden">
      <ol className="flex items-stretch gap-0 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]">
        {names.map((n, i) => {
          const current = i === step
          const done = !current && i <= reached
          const num = <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full border text-[12px] font-semibold ${current ? 'border-primary bg-primary text-on-primary' : done ? 'border-heading text-heading' : 'border-line text-muted'}`}>
            {done ? <IconTick className="size-3.5" /> : i + 1}
          </span>
          // On small screens only the current step shows its name; the others keep their number (and a full name for screen readers).
          const inner = <>{num}<span className={`whitespace-nowrap ${current ? '' : 'sr-only sm:not-sr-only'}`}>{n}</span></>
          const base = 'relative flex min-h-12 items-center gap-2 border-b-2 px-2 text-[14px] sm:px-4 sm:text-[15px]'
          return (
            <li key={n} className="flex">
              {current
                ? <span aria-current="step" className={`${base} border-accent font-semibold text-heading`}>{inner}<span className="sr-only">, step {i + 1} of {names.length}</span></span>
                : done
                  ? <button type="button" onClick={() => onGo(i)} className={`${base} cursor-pointer border-transparent text-ink hover:border-line`}>{inner}<span className="sr-only"> (done, go back)</span></button>
                  : <span className={`${base} border-transparent text-muted`}>{inner}<span className="sr-only"> (not started)</span></span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

// The sticky bar at the bottom of every result screen: the main way forward.
// `quiet` makes the forward button an outline, for screens whose own main action (such as Copy) is the navy one.
export function NextBar({ onBack, next, nextName, onNext, quiet = false, wide = false }: { onBack: (e: { detail: number }) => void; next?: string; nextName?: string; onNext?: (e: { detail: number }) => void; quiet?: boolean; wide?: boolean }) {
  const idle = useIdle(3000)
  return (
    <div className={`sticky bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur print:hidden ${idle ? 'idle' : ''}`}>
      <div className={`wrap flex min-h-[72px] items-center justify-between gap-4 py-3 ${wide ? 'lg:max-w-[1600px]' : ''}`}>
        <ArrowButton back variant="ghost" onClick={onBack}>Back</ArrowButton>
        {next && onNext && <div className="flex items-center gap-4">
          {nextName && <span className="hidden text-[14px] text-muted sm:inline">Next: {nextName}</span>}
          <ArrowButton variant={quiet ? 'accent' : 'primary'} next={!quiet} onClick={onNext} className="min-h-12 px-6 text-base">{next}</ArrowButton>
        </div>}
      </div>
    </div>
  )
}
