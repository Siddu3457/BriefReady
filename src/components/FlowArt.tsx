// One minimal mark for the paste page: a single indigo tick in a soft rounded square. Decorative only.
export default function FlowArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 64 64" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="4" width="56" height="56" rx="16" className="fill-tint stroke-accent" strokeWidth="1.5" />
      <path d="m21 33 8 8 15-17" className="stroke-accent" strokeWidth="5" />
    </svg>
  )
}
