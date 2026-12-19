// One small, minimal picture of what BriefReady does: a client message becomes a clear brief.
// Inline SVG that follows the theme. Decorative only.
export default function FlowArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 200 72" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <rect x="20" y="10" width="56" height="52" rx="10" className="fill-surface stroke-line" strokeWidth="1.5" />
      <path d="M32 28h32M32 40h22" className="stroke-line" strokeWidth="4" />
      <path d="M92 36h16m-6-6 6 6-6 6" className="stroke-slate" strokeWidth="1.6" />
      <rect x="124" y="10" width="56" height="52" rx="10" className="fill-surface stroke-line" strokeWidth="1.5" />
      <path d="m141 37 7 7 14-15" className="stroke-primary" strokeWidth="4" />
    </svg>
  )
}
