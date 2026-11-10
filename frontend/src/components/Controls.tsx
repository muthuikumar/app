import { Eye, EyeOff, Lightbulb, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import type { GameState } from '../game/state';
import { MAX_HINTS } from '../game/state';

interface Props { s: GameState; busy?: boolean; noAssist?: boolean; onRotate: () => void; onUndo: () => void; onHint: () => void; onReset: () => void; onSolution: () => void }

const Btn = ({ testid, label, onClick, disabled, children, accent, compact }: {
  testid: string; label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; accent?: boolean; compact?: boolean;
}) => (
  <button
    type="button"
    data-testid={testid}
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border font-bold uppercase tracking-wider transition-[background-color,transform,opacity] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-35
      ${compact ? 'min-h-[40px] text-[8.5px] lg:min-h-[48px] lg:text-[10px]' : 'min-h-[48px] text-[10px] lg:min-h-[58px] lg:text-[11px]'}
      ${accent ? 'border-lime/70 bg-lime/10 text-lime hover:bg-lime/20' : 'border-line bg-raised text-slate-200 hover:bg-line'}`}
  >
        {children}
        {compact ? <span className="leading-none">{label}</span> : <span className="leading-none">{label}<span className="mt-1 block text-[8px] font-medium normal-case tracking-normal text-muted">Turn 90°</span></span>}
  </button>
);

export const RotateControl = ({ s, onRotate }: { s: GameState; onRotate: () => void }) => {
  const frozen = s.solved || s.showSolution;
  return (
    <div className="flex flex-1 self-stretch">
      <Btn testid="rotate-piece-button" label="Rotate" onClick={onRotate} disabled={!s.selected || frozen} accent={!!s.selected && !frozen}>
        <RotateCw className="h-4 w-4" />
      </Btn>
    </div>
  );
};

export const Controls = ({ s, busy, noAssist, onUndo, onHint, onReset, onSolution }: Omit<Props, 'onRotate'>) => {
  const hintsLeft = MAX_HINTS - s.hintsUsed;
  const frozen = s.solved || s.showSolution;
  return (
    <div data-testid="top-actions" className="flex w-full gap-1.5 lg:gap-2">
      <Btn compact testid="undo-button" label="Undo" onClick={onUndo} disabled={!s.history.length || frozen}>
        <Undo2 className="h-4 w-4" />
      </Btn>
      {!noAssist && <Btn compact testid="hint-button" label="Hint" onClick={onHint} disabled={hintsLeft <= 0 || frozen || busy}>
        <Lightbulb className="h-4 w-4" />
        <span data-testid="hint-count" className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 font-mono text-[9px] text-ink">{hintsLeft}</span>
      </Btn>}
      <Btn compact testid="reset-button" label="Reset" onClick={onReset}>
        <RotateCcw className="h-4 w-4" />
      </Btn>
      {!noAssist && <Btn compact testid="solution-toggle-button" label={s.showSolution ? 'Hide' : 'Solution'} onClick={onSolution} disabled={s.solved || busy}>
        {s.showSolution ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Btn>}
    </div>
  );
};
