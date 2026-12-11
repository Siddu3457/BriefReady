// An original illustration made for BriefReady: a soft client message with two highlighted phrases and a spark.
// Inline SVG (no image file), so it is sharp at any size and follows the light and dark theme.
export default function HeroArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 200 200" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="100" cy="176" rx="62" ry="9" className="fill-line" opacity=".7" />
      {/* Back sheet */}
      <rect x="52" y="30" width="96" height="128" rx="16" className="fill-raised stroke-line" strokeWidth="1.5" transform="rotate(-6 100 94)" />
      {/* Front sheet */}
      <rect x="48" y="26" width="104" height="136" rx="18" className="fill-surface stroke-line" strokeWidth="1.5" />
      {/* Lines of a message, two highlighted */}
      <path d="M66 56h44M66 74h68M66 92h30M66 110h58M66 128h40" className="stroke-line" strokeWidth="6" />
      <path d="M100 74h34" className="stroke-accent" strokeWidth="6" opacity=".9" />
      <path d="M66 110h34" className="stroke-slate" strokeWidth="6" strokeDasharray="1 9" />
      {/* Tick badge */}
      <circle cx="140" cy="140" r="17" className="fill-primary" />
      <path d="m132 140 6 6 11-12" className="stroke-on-primary" strokeWidth="3.4" />
      {/* Spark */}
      <path d="M160 36c.9 6.4 4.6 10.1 11 11-6.4.9-10.1 4.6-11 11-.9-6.4-4.6-10.1-11-11 6.4-.9 10.1-4.6 11-11z" className="fill-accent" />
      <path d="M40 150c.5 3.2 2.3 5 5.5 5.5-3.2.5-5 2.3-5.5 5.5-.5-3.2-2.3-5-5.5-5.5 3.2-.5 5-2.3 5.5-5.5z" className="fill-accent" opacity=".7" />
    </svg>
  )
}
