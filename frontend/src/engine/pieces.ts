import type { PieceDef, PieceId } from './types';

export const PIECES: Record<PieceId, PieceDef> = {
  A: { id: 'A', name: 'Blue · large', w: 3, h: 3 },
  B: { id: 'B', name: 'Blue · small', w: 2, h: 2 },
  C: { id: 'C', name: 'Yellow · tall', w: 3, h: 4 },
  D: { id: 'D', name: 'Yellow · wide', w: 5, h: 2 },
  E: { id: 'E', name: 'Red · tall', w: 2, h: 4 },
  F: { id: 'F', name: 'Red · wide', w: 3, h: 2 },
  G: { id: 'G', name: 'White · short', w: 4, h: 1 },
  H: { id: 'H', name: 'White · long', w: 5, h: 1 },
};

export const PIECE_IDS = Object.keys(PIECES) as PieceId[];
