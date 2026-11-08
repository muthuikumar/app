import { useEffect, useRef, useState } from 'react';
import type { PieceId, Rect } from '../engine/types';
import type { Action, GameState } from './state';
import { clampToBoard, isValidPlacement, orientedDims } from '../engine/engine';
import { sfx } from '../lib/sound';

interface DragInfo { id: PieceId; source: 'tray' | 'board'; x0: number; y0: number; moved: boolean; dx: number; dy: number; w: number; h: number }
export type Ghost = Rect & { id: PieceId; valid: boolean };
export interface Floating { id: PieceId; left: number; top: number; w: number; h: number; cell: number }

/** Pointer-driven drag & drop (mouse + touch) plus tap-to-place for the board. */
export function useDrag(s: GameState, dispatch: React.Dispatch<Action>, boardRef: React.RefObject<HTMLDivElement>) {
  const sRef = useRef(s);
  sRef.current = s;
  const drag = useRef<DragInfo | null>(null);
  const ghostRef = useRef<Ghost | null>(null);
  const lastBoardUp = useRef(0);
  const [floating, setFloating] = useState<Floating | null>(null);
  const [ghost, setGhostState] = useState<Ghost | null>(null);
  const setGhost = (g: Ghost | null) => { ghostRef.current = g; setGhostState(g); };

  const boardBox = () => {
    const b = boardRef.current!.getBoundingClientRect();
    return { b, cell: b.width / sRef.current.level.cols };
  };
  const frozen = () => sRef.current.solved || sRef.current.showSolution;
  const ghostFor = (id: PieceId, rect: Rect): Ghost => {
    const st = sRef.current;
    const r = clampToBoard(st.level, rect);
    return { ...r, id, valid: isValidPlacement(st.level, st.placed, id, r) };
  };

  const begin = (info: Omit<DragInfo, 'moved'>) => { drag.current = { ...info, moved: false }; };

  const onTrayDown = (id: PieceId, e: React.PointerEvent) => {
    const st = sRef.current;
    if (frozen()) return;
    if (st.locked.includes(id)) {
      sfx.error();
      dispatch({ type: 'INVALID', text: 'That piece is a locked clue.' });
      return;
    }
    const placed = st.placed[id];
    dispatch(placed ? { type: 'PICKUP', id } : { type: 'SELECT', id });
    sfx.pick();
    const d = placed ?? orientedDims(id, !!st.rotated[id]);
    const lift = e.pointerType === 'touch' ? 1.3 : 0;
    begin({ id, source: 'tray', x0: e.clientX, y0: e.clientY, dx: d.w / 2, dy: d.h / 2 + lift, w: d.w, h: d.h });
  };

  const onBoardPieceDown = (id: PieceId, e: React.PointerEvent) => {
    const st = sRef.current;
    if (frozen()) return;
    if (st.locked.includes(id)) {
      sfx.error();
      dispatch({ type: 'INVALID', text: 'That piece is locked in place.' });
      return;
    }
    const rect = st.placed[id]!;
    const { b, cell } = boardBox();
    begin({ id, source: 'board', x0: e.clientX, y0: e.clientY, w: rect.w, h: rect.h,
      dx: (e.clientX - b.left) / cell - rect.c, dy: (e.clientY - b.top) / cell - rect.r });
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !boardRef.current) return;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 7) return;
      d.moved = true;
      const { b, cell } = boardBox();
      const left = e.clientX - d.dx * cell;
      const top = e.clientY - d.dy * cell;
      setFloating({ id: d.id, left, top, w: d.w, h: d.h, cell });
      const cx = left + (d.w * cell) / 2, cy = top + (d.h * cell) / 2;
      const near = cx > b.left - cell && cx < b.right + cell && cy > b.top - cell && cy < b.bottom + cell;
      setGhost(near ? ghostFor(d.id, { r: Math.round((top - b.top) / cell), c: Math.round((left - b.left) / cell), w: d.w, h: d.h }) : null);
    };
    const up = () => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.source === 'board') lastBoardUp.current = Date.now();
      const g = ghostRef.current;
      setFloating(null);
      setGhost(null);
      if (!d.moved) {
        if (d.source === 'board') { dispatch({ type: 'PICKUP', id: d.id }); sfx.pick(); }
        return;
      }
      lastBoardUp.current = Date.now();
      if (g && g.valid) { dispatch({ type: 'PLACE', id: d.id, rect: { r: g.r, c: g.c, w: g.w, h: g.h } }); sfx.place(); }
      else if (g) { dispatch({ type: 'INVALID' }); sfx.error(); }
      else if (d.source === 'board') { dispatch({ type: 'PICKUP', id: d.id }); sfx.pick(); }
    };
    const cancel = () => { drag.current = null; setFloating(null); setGhost(null); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onCellTap = (r: number, c: number) => {
    const st = sRef.current;
    if (!st.selected || frozen() || Date.now() - lastBoardUp.current < 350) return;
    const d = orientedDims(st.selected, !!st.rotated[st.selected]);
    const g = ghostFor(st.selected, { r, c, ...d });
    setGhost(null);
    if (g.valid) { dispatch({ type: 'PLACE', id: st.selected, rect: { r: g.r, c: g.c, w: g.w, h: g.h } }); sfx.place(); }
    else { dispatch({ type: 'INVALID' }); sfx.error(); }
  };

  const onHover = (e: React.PointerEvent | null) => {
    const st = sRef.current;
    if (drag.current) return;
    if (!e || e.pointerType !== 'mouse' || !st.selected || frozen()) { if (ghostRef.current) setGhost(null); return; }
    const { b, cell } = boardBox();
    const d = orientedDims(st.selected, !!st.rotated[st.selected]);
    const g = ghostFor(st.selected, { r: Math.floor((e.clientY - b.top) / cell), c: Math.floor((e.clientX - b.left) / cell), ...d });
    const cur = ghostRef.current;
    if (!cur || cur.r !== g.r || cur.c !== g.c || cur.w !== g.w || cur.valid !== g.valid) setGhost(g);
  };

  const draggingBoardId = floating && drag.current?.source === 'board' ? floating.id : null;
  return { floating, ghost, draggingBoardId, onTrayDown, onBoardPieceDown, onCellTap, onHover, clearGhost: () => setGhost(null) };
}
