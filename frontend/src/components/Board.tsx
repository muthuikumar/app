import { forwardRef } from 'react';
import type { Level, PieceId, PlacedMap, Rect } from '../engine/types';
import { PieceBody } from './Piece';

interface Props {
  level: Level;
  placed: PlacedMap;
  locked: PieceId[];
  hiddenId: PieceId | null;
  ghost: (Rect & { id: PieceId; valid: boolean }) | null;
  lastHint: PieceId | null;
  hintsUsed: number;
  onCellTap: (r: number, c: number) => void;
  onPiecePointerDown: (id: PieceId, e: React.PointerEvent) => void;
  onHover: (e: React.PointerEvent | null) => void;
}

const box = (level: Level, p: Rect): React.CSSProperties => ({
  left: `${(p.c / level.cols) * 100}%`,
  top: `${(p.r / level.rows) * 100}%`,
  width: `${(p.w / level.cols) * 100}%`,
  height: `${(p.h / level.rows) * 100}%`,
});

export const Board = forwardRef<HTMLDivElement, Props>(function Board(
  { level, placed, locked, hiddenId, ghost, lastHint, hintsUsed, onCellTap, onPiecePointerDown, onHover }, ref,
) {
  const cells = Array.from({ length: level.rows * level.cols }, (_, i) => [Math.floor(i / level.cols), i % level.cols]);
  return (
    <div className="rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_60px_rgba(0,0,0,.55)]">
      <div
        ref={ref}
        data-testid="game-board"
        className="board-surface relative aspect-square w-full touch-none overflow-hidden rounded-xl"
        onPointerMove={(e) => onHover(e)}
        onPointerLeave={() => onHover(null)}
      >
        {cells.map(([r, c]) => (
          <div key={`${r}-${c}`} data-testid={`board-cell-${r}-${c}`} className="absolute" style={box(level, { r, c, w: 1, h: 1 })} onClick={() => onCellTap(r, c)} />
        ))}
        {level.obstacles.map((o, i) => (
          <div key={`o${i}`} data-testid={`obstacle-${i}`} className="pointer-events-none absolute p-[2px]" style={box(level, o)}>
            <div className="obstacle h-full w-full" />
          </div>
        ))}
        {(Object.entries(placed) as [PieceId, Rect][]).filter(([id]) => id !== hiddenId).map(([id, p]) => (
          <div
            key={`${id}-${p.r}-${p.c}-${p.w}-${id === lastHint ? hintsUsed : 0}`}
            data-testid={`placed-piece-${id}`}
            data-locked={locked.includes(id)}
            className={`anim-pop absolute touch-none p-[2px] ${locked.includes(id) ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
            style={box(level, p)}
            onPointerDown={(e) => onPiecePointerDown(id, e)}
          >
            <div className={`relative h-full w-full rounded-[7px] ${id === lastHint ? 'anim-flash' : ''}`}>
              <PieceBody id={id} w={p.w} h={p.h} locked={locked.includes(id)} />
            </div>
          </div>
        ))}
        {ghost && (
          <div data-testid="ghost-preview" data-valid={ghost.valid} className="pointer-events-none absolute z-10 p-[2px]" style={box(level, ghost)}>
            <div className={`h-full w-full ${ghost.valid ? 'ghost-valid' : 'ghost-invalid'}`} />
          </div>
        )}
      </div>
    </div>
  );
});
