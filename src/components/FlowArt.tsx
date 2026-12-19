// What BriefReady does, as one small picture: a messy client message is sorted into
// Confirmed / Unclear / Missing, then becomes a brief. Inline SVG that follows the theme;
// the steps light up in turn (a still picture when reduced motion is on). Decorative only.
const chips: [label: string, y: number, kind: 'ok' | 'vague' | 'gap'][] = [
  ['Confirmed', 24, 'ok'],
  ['Unclear', 52, 'vague'],
  ['Missing', 80, 'gap'],
]

export default function FlowArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 372 124" className={`flow-art ${className}`} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* 1. The client's message: a chat bubble with uneven lines */}
      <g className="flow-step" style={{ ['--d' as string]: '0s' }}>
        <path d="M14 22a12 12 0 0 1 12-12h74a12 12 0 0 1 12 12v64a12 12 0 0 1-12 12H44l-16 14v-14h-2a12 12 0 0 1-12-12z" className="fill-surface stroke-line" strokeWidth="1.5" />
        <path d="M28 32h52M28 46h68M28 60h36M28 74h58" className="stroke-line" strokeWidth="5" />
        <path d="M64 46h32" className="stroke-accent" strokeWidth="5" />
        <path d="M28 60h36" className="stroke-slate" strokeWidth="5" strokeDasharray="1 8" />
      </g>

      {/* Flow arrows */}
      <path d="M120 62h22" className="flow-dash stroke-slate" strokeWidth="1.6" strokeDasharray="3 4" />
      <path d="m139 58 4 4-4 4" className="stroke-slate" strokeWidth="1.6" />
      <path d="M248 62h22" className="flow-dash stroke-slate" strokeWidth="1.6" strokeDasharray="3 4" />
      <path d="m267 58 4 4-4 4" className="stroke-slate" strokeWidth="1.6" />

      {/* 2. Sorted into three answers */}
      {chips.map(([label, y, kind], i) => (
        <g key={label} className="flow-step" style={{ ['--d' as string]: `${0.5 + i * 0.35}s` }}>
          <rect x="152" y={y} width="88" height="22" rx="11"
            className={kind === 'ok' ? 'fill-tint stroke-accent' : kind === 'vague' ? 'fill-surface stroke-slate' : 'fill-raised stroke-line'}
            strokeWidth="1.3" strokeDasharray={kind === 'vague' ? '2 3' : undefined} />
          {kind === 'ok' && <path d={`m161 ${y + 11} 3 3 6-6`} className="stroke-accent" strokeWidth="1.8" />}
          {kind === 'vague' && <circle cx="166" cy={y + 11} r="3.5" className="stroke-slate" strokeWidth="1.6" strokeDasharray="1.5 2" />}
          {kind === 'gap' && <path d={`m163 ${y + 8} 6 6m0-6-6 6`} className="stroke-slate" strokeWidth="1.6" />}
          <text x="176" y={y + 15} className={kind === 'ok' ? 'fill-accent' : 'fill-muted'} fontSize="11" fontWeight="600" fontFamily="inherit">{label}</text>
        </g>
      ))}

      {/* 3. The brief, ready to send */}
      <g className="flow-step" style={{ ['--d' as string]: '1.7s' }}>
        <rect x="282" y="12" width="76" height="100" rx="12" className="fill-surface stroke-line" strokeWidth="1.5" />
        <path d="M294 30h34" className="stroke-heading" strokeWidth="5" />
        <path d="M294 46h52M294 58h40M294 70h48M294 82h30" className="stroke-line" strokeWidth="4" />
        <circle cx="348" cy="104" r="13" className="fill-primary" />
        <path d="m342 104 4.5 4.5 8-9" className="stroke-on-primary" strokeWidth="2.6" />
      </g>
    </svg>
  )
}
