import { MousePointerClick, RotateCw } from 'lucide-react';
import type { PieceId } from '../engine/types';
import type { GameState } from '../game/state';
import { PIECES } from '../engine/pieces';
import { orientedDims } from '../engine/engine';
import { PieceBody } from './Piece';

interface Props { s: GameState; cell: number; onPointerDown: (id: PieceId, e: React.PointerEvent) => void; onRotate: () => void }

export const SelectedBox = ({ s, cell, onPointerDown, onRotate }: Props) => {
  const id = s.selected && !s.placed[s.selected] ? s.selected : null;
  const d = id ? orientedDims(id, !!s.rotated[id]) : null;
  const canRotate = !!d && d.w !== d.h && !s.solved && !s.showSolution;
  return (
    <div data-testid="selected-piece-card" className="col-span-2 row-span-2 flex flex-col overflow-hidden rounded-xl border border-line bg-raised/70">
      <div data-testid="selected-piece-box" data-piece={id ?? ''} aria-label={id ? `Selected ${PIECES[id].name}, drag onto the board` : 'No block selected'}
        onPointerDown={(e) => id && onPointerDown(id, e)}
        className={`relative flex min-w-0 flex-1 touch-none items-center justify-center p-2 ${id ? 'cursor-grab' : ''}`}>
        <div className="relative aspect-square max-h-full" style={{ width: `min(100%, ${cell * 5}px)`,
          backgroundImage: 'linear-gradient(to right, rgba(148,163,184,.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,.12) 1px, transparent 1px)',
          backgroundSize: '20% 20%' }}>
          {id && d ? (
            <div className="absolute" style={{ width: `${d.w * 20}%`, height: `${d.h * 20}%`, left: `${Math.floor((5 - d.w) / 2) * 20}%`, top: `${Math.floor((5 - d.h) / 2) * 20}%` }}>
              <PieceBody id={id} w={d.w} h={d.h} />
            </div>
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-[9px] font-semibold uppercase tracking-wider text-muted">
              <MousePointerClick className="h-4 w-4" />{s.showSolution ? 'Solution shown' : s.solved ? 'Solved!' : 'Tap a block'}
            </div>
          )}
        </div>
        {id && d && <span data-testid="selected-piece-label" className="absolute left-1.5 top-1.5 whitespace-nowrap rounded-full border border-line bg-ink/90 px-1.5 font-mono text-[9px] font-bold text-lime">{id} · {d.w}×{d.h}</span>}
      </div>
      <button type="button" data-testid="rotate-piece-button" onClick={onRotate} disabled={!canRotate} title="Rotate 90°" aria-label="Rotate 90°"
        className="flex h-10 items-center justify-center gap-1.5 border-t border-line text-[10px] font-bold uppercase tracking-wider text-lime transition-[background-color,opacity] duration-150 hover:bg-lime/10 active:bg-lime/20 disabled:pointer-events-none disabled:text-muted disabled:opacity-50 lg:h-11">
        <RotateCw className="h-4 w-4" /> Rotate 90°
      </button>
    </div>
  );
};
