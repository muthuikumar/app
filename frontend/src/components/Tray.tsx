import { Check, Lock } from 'lucide-react';
import type { PieceId } from '../engine/types';
import type { GameState } from '../game/state';
import { PIECES } from '../engine/pieces';
import { orientedDims } from '../engine/engine';
import { PieceMini } from './Piece';

interface Props { s: GameState; cell: number; bare?: boolean; onPointerDown: (id: PieceId, e: React.PointerEvent) => void }

export const Tray = ({ s, cell, bare, onPointerDown }: Props) => (
  <div data-testid="piece-tray" className={bare ? 'contents' : 'grid grid-cols-4 gap-1.5 lg:gap-2.5'}>
    {s.level.pieces.map((id) => {
      const placed = s.placed[id];
      const locked = s.locked.includes(id);
      const d = placed ?? orientedDims(id, !!s.rotated[id]);
      const selected = s.selected === id;
      return (
        <button
          key={id}
          type="button"
          data-testid={`tray-piece-${id}`}
          data-state={locked ? 'locked' : placed ? 'placed' : selected ? 'selected' : 'available'}
          aria-label={`${PIECES[id].name}, ${d.w} by ${d.h}`}
          onPointerDown={(e) => onPointerDown(id, e)}
          className={`relative flex min-h-[66px] touch-none flex-col items-center justify-center gap-1 rounded-xl border transition-[background-color,border-color,opacity,transform] duration-150 active:scale-95 lg:min-h-[100px] lg:gap-2
            ${selected ? 'border-lime bg-lime/10 shadow-[0_0_0_2px_rgba(200,245,66,.35)]' : 'border-line bg-raised/70 hover:border-slate-500'}
            ${placed ? 'opacity-40' : ''} ${locked ? 'cursor-not-allowed' : 'cursor-grab'}`}
        >
          <div className="tray-mini flex h-[42px] items-center justify-center lg:h-[72px]">
            <PieceMini id={id} w={d.w} h={d.h} cell={cell} />
          </div>
          <span className="font-mono text-[9px] font-bold text-muted lg:text-[11px]">{id} · {d.w}×{d.h}</span>
          {placed && (
            <span className="absolute right-1 top-1 text-muted">{locked ? <Lock className="h-3 w-3" /> : <Check className="h-3 w-3 text-lime" strokeWidth={3} />}</span>
          )}
        </button>
      );
    })}
  </div>
);
