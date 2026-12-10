// An original line drawing of a classical facade, made for BriefReady (no third-party image, no licence needed).
// Inline SVG: about 3 KB, self-hosted, sharp at any size, and it follows the light and dark theme.
const COLS = [0, 1, 2, 3, 4, 5].map(i => 122 + i * 46)

export default function HeroArt({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 480 540" className={className} fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Survey grid */}
      <g className="stroke-line" strokeWidth="1">
        {[60, 140, 220, 300, 380, 460].map(y => <path key={y} d={`M20 ${y}H460`} />)}
        {[40, 120, 200, 280, 360, 440].map(x => <path key={x} d={`M${x} 20V520`} />)}
      </g>
      {/* Arch behind the portico */}
      <path d="M70 500V230a170 170 0 0 1 340 0v270" className="stroke-line" strokeWidth="1.5" />
      <path d="M92 500V236a148 148 0 0 1 296 0v264" className="stroke-gold" strokeWidth="1" opacity=".7" />
      {/* Pediment and oculus */}
      <path d="M104 196 240 124l136 72z" className="stroke-heading" strokeWidth="1.5" />
      <path d="M134 188 240 136l106 52" className="stroke-gold" strokeWidth="1" />
      <circle cx="240" cy="168" r="11" className="stroke-heading" strokeWidth="1.25" />
      {/* Entablature */}
      <path d="M104 196h272v26H104zM104 208h272" className="stroke-heading" strokeWidth="1.25" />
      {/* Columns with capitals, bases and fluting */}
      <g className="stroke-heading" strokeWidth="1.25">
        {COLS.map(x => (
          <g key={x}>
            <path d={`M${x - 12} 222h24v8h-24zM${x - 9} 230h18v196h-18zM${x - 12} 426h24v8h-24z`} />
            <path d={`M${x - 3} 236v184M${x + 3} 236v184`} strokeWidth=".75" opacity=".55" />
          </g>
        ))}
      </g>
      {/* Steps */}
      <path d="M92 434h296v14H92zM80 448h320v14H80zM68 462h344v14H68z" className="stroke-heading" strokeWidth="1.25" />
      {/* Ground line and a gold measure, like an architect's scale bar */}
      <path d="M30 476h420" className="stroke-heading" strokeWidth="1" />
      <path d="M300 506h120M300 500v12M330 502v8M360 500v12M390 502v8M420 500v12" className="stroke-gold" strokeWidth="1.25" />
    </svg>
  )
}
