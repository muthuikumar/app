import { Eye, EyeOff, Lightbulb, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import type { GameState } from '../game/state';
import { MAX_HINTS } from '../game/state';

interface Props { s: GameState; busy?: boolean; noAssist?: boolean; onRotate: () => void; onUndo: () => void; onHint: () => void; onReset: () => void; onSolution: () => void }

const Btn = ({ testid, label, onClick, disabled, children, accent }: {
  testid: string; label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode; accent?: boolean;
}) => (
  <button
    type="button"
    data-testid={testid}
    onClick={onClick}
    disabled={disabled}
    className={`relative flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-[background-color,transform,opacity] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-35 lg:min-h-[58px] lg:text-[11px]
      ${accent ? 'border-lime bg-lime text-ink hover:bg-lime/90' : 'border-line bg-raised text-slate-200 hover:bg-line'}`}
  >
    {children}
    <span>{label}</span>
  </button>
);

export const Controls = ({ s, busy, noAssist, onRotate, onUndo, onHint, onReset, onSolution }: Props) => {
  const hintsLeft = MAX_HINTS - s.hintsUsed;
  const frozen = s.solved || s.showSolution;
  return (
    <div className="flex gap-1.5 lg:gap-2">
      <Btn testid="rotate-piece-button" label="Rotate" onClick={onRotate} disabled={!s.selected || frozen} accent={!!s.selected && !frozen}>
        <RotateCw className="h-4 w-4" />
      </Btn>
      <Btn testid="undo-button" label="Undo" onClick={onUndo} disabled={!s.history.length || frozen}>
        <Undo2 className="h-4 w-4" />
      </Btn>
      {!noAssist && <Btn testid="hint-button" label="Hint" onClick={onHint} disabled={hintsLeft <= 0 || frozen || busy}>
        <Lightbulb className="h-4 w-4" />
        <span data-testid="hint-count" className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-amber-400 px-1 font-mono text-[9px] text-ink">{hintsLeft}</span>
      </Btn>}
      <Btn testid="reset-button" label="Reset" onClick={onReset}>
        <RotateCcw className="h-4 w-4" />
      </Btn>
      {!noAssist && <Btn testid="solution-toggle-button" label={s.showSolution ? 'Hide' : 'Solution'} onClick={onSolution} disabled={s.solved || busy}>
        {s.showSolution ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Btn>}
    </div>
  );
};
