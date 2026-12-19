// One minimal mark for the paste page: a simple note page with a few lines. Decorative only.
export default function FlowArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 96 112" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="6" width="84" height="100" rx="16" className="fill-tint stroke-accent" strokeWidth="3" />
      <path d="M28 38h40M28 56h40M28 74h22" className="stroke-accent" strokeWidth="6" />
    </svg>
  )
}
