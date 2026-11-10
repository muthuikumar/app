import { MousePointerClick } from 'lucide-react';
import type { PieceId } from '../engine/types';
import type { GameState } from '../game/state';
import { PIECES } from '../engine/pieces';
import { orientedDims } from '../engine/engine';
import { PieceBody } from './Piece';

interface Props { s: GameState; cell: number; onPointerDown: (id: PieceId, e: React.PointerEvent) => void }

export const SelectedBox = ({ s, cell, onPointerDown }: Props) => {
  const id = s.selected && !s.placed[s.selected] ? s.selected : null;
  const d = id ? orientedDims(id, !!s.rotated[id]) : null;
  return (
    <div data-testid="selected-piece-box" data-piece={id ?? ''} aria-label={id ? `Selected ${PIECES[id].name}, drag onto the board` : 'No block selected'}
      onPointerDown={(e) => id && onPointerDown(id, e)}
      className={`relative flex flex-1 touch-none items-center justify-center rounded-xl border border-line bg-raised/70 p-1.5 ${id ? 'cursor-grab' : ''}`}>
      <div className="relative" style={{ width: cell * 5, height: cell * 5,
        backgroundImage: 'linear-gradient(to right, rgba(148,163,184,.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,.12) 1px, transparent 1px)',
        backgroundSize: `${cell}px ${cell}px` }}>
        {id && d ? (
          <div className="absolute" style={{ width: d.w * cell, height: d.h * cell, left: Math.floor((5 - d.w) / 2) * cell, top: Math.floor((5 - d.h) / 2) * cell }}>
            <PieceBody id={id} w={d.w} h={d.h} />
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-[9px] font-semibold uppercase tracking-wider text-muted">
            <MousePointerClick className="h-4 w-4" />{s.showSolution ? 'Solution shown' : s.solved ? 'Solved!' : 'Tap a block'}
          </div>
        )}
      </div>
      {id && d && <span data-testid="selected-piece-label" className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-ink px-1.5 font-mono text-[9px] font-bold text-lime">{id} · {d.w}×{d.h}</span>}
    </div>
  );
};
