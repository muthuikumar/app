import type { Level, PieceId, PlacedMap, Placement, Rect } from './types';
import { PIECES } from './pieces';

export const overlaps = (a: Rect, b: Rect) =>
  a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r;

export const inBounds = (level: Level, p: Rect) =>
  p.r >= 0 && p.c >= 0 && p.r + p.h <= level.rows && p.c + p.w <= level.cols;

export const sameRect = (a?: Rect, b?: Rect) => !!a && !!b && a.r === b.r && a.c === b.c && a.w === b.w && a.h === b.h;

export const orientedDims = (id: PieceId, rotated: boolean) => {
  const { w, h } = PIECES[id];
  return rotated ? { w: h, h: w } : { w, h };
};

export const isRotated = (id: PieceId, rect: Rect) => rect.w !== PIECES[id].w;

export const clampToBoard = (level: Level, p: Rect): Rect => ({
  ...p,
  r: Math.max(0, Math.min(level.rows - p.h, p.r)),
  c: Math.max(0, Math.min(level.cols - p.w, p.c)),
});

/** Collision check: in bounds, clear of obstacles, clear of every other placed piece. */
export function isValidPlacement(level: Level, placed: PlacedMap, id: PieceId, p: Rect): boolean {
  if (!inBounds(level, p)) return false;
  const dims = PIECES[id];
  if (!((p.w === dims.w && p.h === dims.h) || (p.w === dims.h && p.h === dims.w))) return false;
  if (level.obstacles.some((o) => overlaps(p, o))) return false;
  return Object.entries(placed).every(([other, q]) => other === id || !q || !overlaps(p, q));
}

export const openCellCount = (level: Level) =>
  level.rows * level.cols - level.obstacles.reduce((n, o) => n + o.w * o.h, 0);

export const filledCellCount = (placed: PlacedMap) =>
  Object.values(placed).reduce((n, p) => n + (p ? p.w * p.h : 0), 0);

/** Any complete, non-overlapping fit that covers every open square counts as a win. */
export function isSolved(level: Level, placed: PlacedMap): boolean {
  if (!level.pieces.every((id) => placed[id])) return false;
  const cells = new Set<number>();
  for (const id of level.pieces) {
    const p = placed[id]!;
    if (!isValidPlacement(level, placed, id, p)) return false;
    for (let r = p.r; r < p.r + p.h; r++) for (let c = p.c; c < p.c + p.w; c++) cells.add(r * level.cols + c);
  }
  return cells.size === openCellCount(level);
}

export const solutionMap = (level: Level): PlacedMap =>
  Object.fromEntries(level.solution.map(({ id, ...rect }) => [id, rect]));

export const cluePlacements = (level: Level): PlacedMap =>
  Object.fromEntries(level.solution.filter((s) => level.clues.includes(s.id)).map(({ id, ...rect }) => [id, rect]));

/** Next hint: a solution piece not yet in its solution spot, preferring ones whose spot is free. */
export function findHint(level: Level, placed: PlacedMap, locked: PieceId[]): { target: Placement; evict: PieceId[] } | null {
  const pending = level.solution.filter((s) => !locked.includes(s.id) && !sameRect(placed[s.id], s));
  if (!pending.length) return null;
  const blockersOf = (s: Placement) =>
    (Object.entries(placed) as [PieceId, Rect][]).filter(([id, q]) => id !== s.id && overlaps(s, q)).map(([id]) => id);
  const target = pending.find((s) => !placed[s.id] && blockersOf(s).length === 0) ?? pending.find((s) => blockersOf(s).length === 0) ?? pending[0];
  return { target, evict: blockersOf(target).filter((id) => !locked.includes(id)) };
}

/** Sanity check for level data; returns a list of problems (empty when the level is valid). */
export function validateLevel(level: Level): string[] {
  const errors: string[] = [];
  const area = level.pieces.reduce((n, id) => n + PIECES[id].w * PIECES[id].h, 0);
  if (area !== openCellCount(level)) errors.push(`${level.id}: piece area ${area} ≠ open cells ${openCellCount(level)}`);
  level.obstacles.forEach((o, i) => {
    if (!inBounds(level, o)) errors.push(`${level.id}: obstacle ${i} out of bounds`);
    if (level.obstacles.some((q, j) => j > i && overlaps(o, q))) errors.push(`${level.id}: obstacle ${i} overlaps another`);
  });
  if (!isSolved(level, solutionMap(level))) errors.push(`${level.id}: stored solution is not a complete valid fit`);
  return errors;
}

export const starsFor = (hintsUsed: number, solutionViewed: boolean) =>
  solutionViewed ? 1 : hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
