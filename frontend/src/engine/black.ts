import type { Rect } from '../engine/types';

export type BlackId = 'K1' | 'K2' | 'K3';
export type BlackRotation = 0 | 90;
export interface BlackPlacement { pieceId: BlackId; row: number; col: number; rotation: BlackRotation }
export type BlackMap = Partial<Record<BlackId, BlackPlacement>>;

/** Black blocks: length at rotation 0 runs horizontally. Rotation rules are configurable here. */
export const BLACK_DEFS: Record<BlackId, { length: number; rotatable: boolean }> = {
  K1: { length: 3, rotatable: true },
  K2: { length: 2, rotatable: true },
  K3: { length: 1, rotatable: false },
};
export const BLACK_IDS = Object.keys(BLACK_DEFS) as BlackId[];
export const BOARD = 8;

export const blackRect = (p: Pick<BlackPlacement, 'pieceId' | 'row' | 'col' | 'rotation'>): Rect => {
  const len = BLACK_DEFS[p.pieceId].length;
  return p.rotation === 0 ? { r: p.row, c: p.col, w: len, h: 1 } : { r: p.row, c: p.col, w: 1, h: len };
};

const overlaps = (a: Rect, b: Rect) => a.c < b.c + b.w && a.c + a.w > b.c && a.r < b.r + b.h && a.r + a.h > b.r;

/** Returns a user-facing reason when the placement is illegal (never auto-corrects). */
export function placementIssue(p: BlackPlacement, all: BlackMap): string | null {
  const r = blackRect(p);
  if (r.r < 0 || r.c < 0 || r.r + r.h > BOARD || r.c + r.w > BOARD) return `${p.pieceId} would stick out of the board.`;
  for (const id of BLACK_IDS) {
    const q = all[id];
    if (id !== p.pieceId && q && overlaps(r, blackRect(q))) return `${p.pieceId} would overlap ${id}.`;
  }
  return null;
}

export const layoutKey = (m: BlackMap) =>
  BLACK_IDS.filter((id) => m[id]).map((id) => `${id}:${m[id]!.row},${m[id]!.col},${m[id]!.rotation}`).join('|');

export const toList = (m: BlackMap) => BLACK_IDS.flatMap((id) => (m[id] ? [m[id]!] : []));
