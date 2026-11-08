import { ChevronLeft } from 'lucide-react';
import type { Rect } from '../engine/types';

export const PageShell = ({ title, kicker, onBack, children, testid }: {
  title: string; kicker: string; onBack: () => void; children: React.ReactNode; testid: string;
}) => (
  <div data-testid={testid} className="relative z-10 mx-auto min-h-[100dvh] max-w-5xl px-4 pb-16 pt-[max(12px,env(safe-area-inset-top))] lg:px-10 lg:pt-10">
    <header className="flex items-center gap-3 py-2">
      <button type="button" data-testid="page-back-button" onClick={onBack} aria-label="Back"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-lime">{kicker}</div>
        <h1 className="truncate font-display text-xl font-black tracking-tight lg:text-3xl">{title}</h1>
      </div>
    </header>
    {children}
  </div>
);

export const MiniBoard = ({ obstacles, size = 'w-24', rows = 8, cols = 8 }: { obstacles: Rect[]; size?: string; rows?: number; cols?: number }) => (
  <div className={`board-surface relative aspect-square ${size} shrink-0 rounded-lg border border-line`} aria-label="Black block layout preview">
    {obstacles.map((o, i) => (
      <div key={i} className="obstacle absolute !rounded-[2px]"
        style={{ left: `${(o.c / cols) * 100}%`, top: `${(o.r / rows) * 100}%`, width: `${(o.w / cols) * 100}%`, height: `${(o.h / rows) * 100}%` }} />
    ))}
  </div>
);

export const Field = ({ label, value, onChange, max, testid, multiline, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; max: number; testid: string; multiline?: boolean; placeholder?: string;
}) => (
  <label className="block">
    <span className="mb-1 flex justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
      {label}<span className="font-mono normal-case">{value.length}/{max}</span>
    </span>
    {multiline ? (
      <textarea data-testid={testid} value={value} maxLength={max} rows={2} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        className="w-full select-text resize-none rounded-xl border border-line bg-raised px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-lime" />
    ) : (
      <input data-testid={testid} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        className="w-full select-text rounded-xl border border-line bg-raised px-3 py-2.5 text-sm text-slate-100 outline-none transition-colors placeholder:text-slate-500 focus:border-lime" />
    )}
  </label>
);

export const ActionButton = ({ testid, onClick, children, variant = 'ghost', disabled, href }: {
  testid: string; onClick?: () => void; children: React.ReactNode; variant?: 'primary' | 'ghost' | 'orange'; disabled?: boolean; href?: string;
}) => {
  const cls = `flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold transition-[background-color,transform,opacity] duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-40
    ${variant === 'primary' ? 'bg-lime text-ink hover:bg-lime/90' : variant === 'orange' ? 'bg-orange-400 text-ink hover:bg-orange-300' : 'border border-line bg-raised text-slate-100 hover:bg-line'}`;
  if (href) return <a data-testid={testid} href={href} target="_blank" rel="noopener noreferrer" className={cls}>{children}</a>;
  return <button type="button" data-testid={testid} onClick={onClick} disabled={disabled} className={cls}>{children}</button>;
};

export const fmtClock = (ms: number) => {
  const t = Math.round(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
