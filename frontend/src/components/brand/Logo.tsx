// GridDare "Blocked Grid" symbol — same geometry as /public/brand/griddare-symbol.svg (scripts/brand_assets_v2.py).
// Symbolic only: never derive puzzle geometry from it.
const BARS: [number, number, number, number, 'charcoal' | 'lime'][] = [
  [12, 44, 12, 38, 'charcoal'],
  [30, 70, 12, 12, 'charcoal'],
  [50, 35, 35, 13, 'lime'],
  [50, 54, 35, 13, 'charcoal'],
];

interface MarkProps { size?: number; stroke?: string; charcoal?: string; accent?: string; className?: string; animated?: boolean; title?: string }

/** Puzzle-board outline with three charcoal obstacles and one lime highlight. */
export const GMark = ({ size = 40, stroke = '#F8FAFC', charcoal = '#3A3F46', accent = '#C8F542', className = '', animated = false, title = 'GridDare puzzle-board symbol' }: MarkProps) => (
  <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={title}>
    <rect x="5" y="5" width="90" height="90" rx="14" fill="none" stroke={stroke} strokeWidth="6" />
    {BARS.map(([x, y, w, h, k], i) => (
      <rect key={i} x={x} y={y} width={w} height={h} rx="2.5" fill={k === 'lime' ? accent : charcoal}
        style={animated ? { animation: `tile-in .45s ${0.15 + i * 0.12}s both cubic-bezier(.2,.9,.3,1.2)`, transformOrigin: `${x + w / 2}px ${y + h / 2}px` } : undefined} />
    ))}
  </svg>
);

export const Wordmark = ({ className = '' }: { className?: string }) => (
  <span className={`font-display font-extrabold tracking-tight ${className}`}>
    <span className="text-[#F8FAFC]">Grid</span><span className="text-lime">Dare</span>
  </span>
);

export const LogoLockup = ({ size = 40, text = 'text-2xl', tagline = false }: { size?: number; text?: string; tagline?: boolean }) => (
  <div className="flex items-center gap-3" data-testid="griddare-logo">
    <GMark size={size} />
    <div className="leading-none max-[359px]:hidden">
      <Wordmark className={text} />
      {tagline && <div data-testid="brand-tagline" className="mt-1 text-[11px] font-medium text-[#F8FAFC]/90 max-[420px]:hidden">Set the Blocks. Solve the Dare.</div>}
    </div>
  </div>
);
