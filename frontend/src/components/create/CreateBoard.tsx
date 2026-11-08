import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { BLACK_DEFS, BLACK_IDS, blackRect, placementIssue, type BlackId, type BlackMap, type BlackPlacement, type BlackRotation } from '../../engine/black';
import type { Rect } from '../../engine/types';

interface Props {
  placements: BlackMap;
  selected: BlackId | null;
  trayRot: Record<BlackId, BlackRotation>;
  disabled?: boolean;
  onSelect: (id: BlackId) => void;
  onPlace: (p: BlackPlacement) => void;
  onRemove: (id: BlackId) => void;
  onInvalid: (msg: string) => void;
}

interface Drag { id: BlackId; source: 'tray' | 'board'; x0: number; y0: number; moved: boolean; dx: number; dy: number; rotation: BlackRotation }
type Ghost = BlackPlacement & { valid: boolean };

const pct = (p: Rect): React.CSSProperties => ({ left: `${p.c * 12.5}%`, top: `${p.r * 12.5}%`, width: `${p.w * 12.5}%`, height: `${p.h * 12.5}%` });

/** Creator board: drag/snap the three real black blocks (K1 1×3, K2 1×2, K3 1×1). Illegal drops are rejected, not corrected. */
export const CreateBoard = ({ placements, selected, trayRot, disabled, onSelect, onPlace, onRemove, onInvalid }: Props) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const ghostRef = useRef<Ghost | null>(null);
  const lastUp = useRef(0);
  const [ghost, setGhostState] = useState<Ghost | null>(null);
  const [floating, setFloating] = useState<{ id: BlackId; left: number; top: number; w: number; h: number } | null>(null);
  const props = useRef({ placements, onPlace, onRemove, onInvalid });
  props.current = { placements, onPlace, onRemove, onInvalid };
  const setGhost = (g: Ghost | null) => { ghostRef.current = g; setGhostState(g); };

  const start = (id: BlackId, source: Drag['source'], e: React.PointerEvent) => {
    if (disabled) return;
    onSelect(id);
    const cur = placements[id];
    const rotation = source === 'board' && cur ? cur.rotation : trayRot[id];
    const b = boardRef.current!.getBoundingClientRect();
    const cell = b.width / 8;
    const r = blackRect({ pieceId: id, row: 0, col: 0, rotation });
    const lift = e.pointerType === 'touch' ? 1.2 : 0;
    drag.current = source === 'board' && cur
      ? { id, source, x0: e.clientX, y0: e.clientY, moved: false, rotation, dx: (e.clientX - b.left) / cell - cur.col, dy: (e.clientY - b.top) / cell - cur.row }
      : { id, source, x0: e.clientX, y0: e.clientY, moved: false, rotation, dx: r.w / 2, dy: r.h / 2 + lift };
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !boardRef.current) return;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 7) return;
      d.moved = true;
      const b = boardRef.current.getBoundingClientRect();
      const cell = b.width / 8;
      const r = blackRect({ pieceId: d.id, row: 0, col: 0, rotation: d.rotation });
      const left = e.clientX - d.dx * cell, top = e.clientY - d.dy * cell;
      setFloating({ id: d.id, left, top, w: r.w * cell, h: r.h * cell });
      const cx = left + (r.w * cell) / 2, cy = top + (r.h * cell) / 2;
      const near = cx > b.left - cell && cx < b.right + cell && cy > b.top - cell && cy < b.bottom + cell;
      if (!near) { setGhost(null); return; }
      const p: BlackPlacement = { pieceId: d.id, row: Math.round((top - b.top) / cell), col: Math.round((left - b.left) / cell), rotation: d.rotation };
      setGhost({ ...p, valid: !placementIssue(p, props.current.placements) });
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      const g = ghostRef.current;
      setGhost(null);
      setFloating(null);
      if (!d.moved) return;
      lastUp.current = Date.now();
      const { onPlace, onRemove, onInvalid, placements: all } = props.current;
      if (g) {
        const issue = placementIssue(g, all);
        if (issue) onInvalid(issue); else onPlace({ pieceId: g.pieceId, row: g.row, col: g.col, rotation: g.rotation });
      } else if (d.source === 'board') onRemove(d.id);
    };
    const cancel = () => { drag.current = null; setGhost(null); setFloating(null); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); };
  }, []);

  const tapCell = (row: number, col: number) => {
    if (disabled || !selected || Date.now() - lastUp.current < 350) return;
    const rotation = placements[selected]?.rotation ?? trayRot[selected];
    const p: BlackPlacement = { pieceId: selected, row, col, rotation };
    const issue = placementIssue(p, placements);
    if (issue) onInvalid(issue); else onPlace(p);
  };

  const draggingBoard = floating && drag.current?.source === 'board' ? floating.id : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="mx-auto w-full max-w-[460px] rounded-2xl border border-line bg-surface p-2 shadow-[0_20px_60px_rgba(0,0,0,.5)]">
        <div ref={boardRef} data-testid="create-board" className="board-surface relative aspect-square w-full touch-none overflow-hidden rounded-xl">
          {Array.from({ length: 64 }, (_, i) => (
            <div key={i} data-testid={`create-cell-${Math.floor(i / 8)}-${i % 8}`} className="absolute" style={pct({ r: Math.floor(i / 8), c: i % 8, w: 1, h: 1 })}
              onClick={() => tapCell(Math.floor(i / 8), i % 8)} />
          ))}
          {BLACK_IDS.map((id) => {
            const p = placements[id];
            if (!p || id === draggingBoard) return null;
            return (
              <div key={id} data-testid={`create-black-${id}`} data-row={p.row} data-col={p.col} data-rotation={p.rotation}
                role="button" aria-label={`${id} at row ${p.row + 1}, column ${p.col + 1}`}
                className="anim-pop absolute cursor-grab touch-none p-[2px]" style={pct(blackRect(p))} onPointerDown={(e) => start(id, 'board', e)}>
                <div className={`obstacle flex h-full w-full items-center justify-center font-mono text-[10px] font-bold text-slate-400 ${selected === id ? 'ring-2 ring-lime ring-offset-1 ring-offset-ink' : ''}`}>{id}</div>
              </div>
            );
          })}
          {ghost && (
            <div data-testid="create-ghost" data-valid={ghost.valid} className="pointer-events-none absolute z-10 p-[2px]" style={pct(blackRect(ghost))}>
              <div className={`h-full w-full ${ghost.valid ? 'ghost-valid' : 'ghost-invalid'}`} />
            </div>
          )}
        </div>
      </div>

      <div data-testid="black-tray" className="mx-auto grid w-full max-w-[460px] grid-cols-3 gap-2">
        {BLACK_IDS.map((id) => {
          const placed = !!placements[id];
          const rot = placements[id]?.rotation ?? trayRot[id];
          const r = blackRect({ pieceId: id, row: 0, col: 0, rotation: rot });
          return (
            <button key={id} type="button" data-testid={`black-tray-${id}`} data-state={placed ? 'placed' : selected === id ? 'selected' : 'available'}
              aria-label={`Black block ${id}, ${BLACK_DEFS[id].length} cells${BLACK_DEFS[id].rotatable ? ', rotatable' : ''}`}
              onPointerDown={(e) => start(id, placed ? 'board' : 'tray', e)}
              className={`relative flex h-[84px] touch-none flex-col items-center justify-center gap-2 rounded-xl border transition-[border-color,background-color,opacity] duration-150
                ${selected === id ? 'border-lime bg-lime/10' : 'border-line bg-raised/70'} ${placed ? 'opacity-50' : ''} ${disabled ? 'cursor-not-allowed' : 'cursor-grab'}`}>
              <div className="obstacle" style={{ width: r.w * 14, height: r.h * 14 }} />
              <span className="font-mono text-[10px] font-bold text-muted">{id} · 1×{BLACK_DEFS[id].length}{placed ? ' ✓' : ''}</span>
              {BLACK_DEFS[id].rotatable && <RotateCw className="absolute right-1.5 top-1.5 h-3 w-3 text-muted" />}
            </button>
          );
        })}
      </div>

      {floating && (
        <div className="obstacle pointer-events-none fixed z-40 opacity-90 drop-shadow-[0_18px_24px_rgba(0,0,0,.6)]"
          style={{ left: floating.left, top: floating.top, width: floating.w, height: floating.h }} />
      )}
    </div>
  );
};
