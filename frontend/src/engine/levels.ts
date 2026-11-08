import type { Difficulty, Level, PieceId, Placement, Rect } from './types';
import { PIECE_IDS } from './pieces';
import { EXPERT_RAW } from './expertLevels';

// Phase 1: original board — black obstacles stay fixed. Future packs can give each level its own obstacles.
const PHASE1_OBSTACLES: Rect[] = [
  { r: 0, c: 0, w: 3, h: 1 },
  { r: 4, c: 2, w: 1, h: 2 },
  { r: 4, c: 7, w: 1, h: 1 },
];

interface RawLevel { name: string; solution: Placement[]; fixed: PieceId[]; obstacles?: Rect[] }

const PHASE1: RawLevel[] = [
  { name: 'First Fit', fixed: ['A', 'B', 'C', 'G'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 4, w: 3 }, { id: 'D', r: 6, c: 3, h: 2, w: 5 },
    { id: 'E', r: 0, c: 6, h: 4, w: 2 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 4, c: 3, h: 1, w: 4 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
  { name: 'Warm Up', fixed: ['A', 'C', 'G', 'H'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 2, c: 3, h: 3, w: 4 }, { id: 'D', r: 5, c: 3, h: 2, w: 5 },
    { id: 'E', r: 0, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 7, c: 3, h: 1, w: 5 }] },
  { name: 'The Corner', fixed: ['B', 'C', 'G'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 5, h: 4, w: 3 }, { id: 'D', r: 5, c: 3, h: 2, w: 5 },
    { id: 'E', r: 0, c: 3, h: 4, w: 2 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 4, c: 3, h: 1, w: 4 }, { id: 'H', r: 7, c: 3, h: 1, w: 5 }] },
  { name: 'Shift & Fit', fixed: ['A', 'D', 'H'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 4, w: 3 }, { id: 'D', r: 5, c: 3, h: 2, w: 5 },
    { id: 'E', r: 0, c: 6, h: 4, w: 2 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 4, c: 3, h: 1, w: 4 }, { id: 'H', r: 7, c: 3, h: 1, w: 5 }] },
  { name: 'Mind the Gap', fixed: ['C', 'G'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 3, w: 4 }, { id: 'D', r: 6, c: 3, h: 2, w: 5 },
    { id: 'E', r: 3, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
  { name: 'Sideways', fixed: ['B', 'F'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 2, c: 3, h: 3, w: 4 }, { id: 'D', r: 6, c: 0, h: 2, w: 5 },
    { id: 'E', r: 0, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 5, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
  { name: 'Tight Spaces', fixed: ['D', 'H'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 3, w: 4 }, { id: 'D', r: 5, c: 3, h: 2, w: 5 },
    { id: 'E', r: 3, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 7, c: 3, h: 1, w: 5 }] },
  { name: 'Think Ahead', fixed: ['C'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 2, c: 3, h: 3, w: 4 }, { id: 'D', r: 6, c: 3, h: 2, w: 5 },
    { id: 'E', r: 0, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 0, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
  { name: 'Almost Expert', fixed: ['F'], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 3, w: 4 }, { id: 'D', r: 6, c: 0, h: 2, w: 5 },
    { id: 'E', r: 3, c: 3, h: 2, w: 4 }, { id: 'F', r: 6, c: 5, h: 2, w: 3 }, { id: 'G', r: 0, c: 7, h: 4, w: 1 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
  { name: 'Master Fit', fixed: [], solution: [
    { id: 'A', r: 1, c: 0, h: 3, w: 3 }, { id: 'B', r: 4, c: 0, h: 2, w: 2 }, { id: 'C', r: 0, c: 3, h: 4, w: 3 }, { id: 'D', r: 6, c: 0, h: 2, w: 5 },
    { id: 'E', r: 0, c: 6, h: 4, w: 2 }, { id: 'F', r: 6, c: 5, h: 2, w: 3 }, { id: 'G', r: 4, c: 3, h: 1, w: 4 }, { id: 'H', r: 5, c: 3, h: 1, w: 5 }] },
];

const difficultyFor = (i: number): Difficulty => (i < 2 ? 'Beginner' : i < 5 ? 'Intermediate' : i < 8 ? 'Advanced' : 'Expert');

const ORIGINAL: Level[] = PHASE1.map((raw, i) => ({
  id: `p1-${String(i + 1).padStart(2, '0')}`,
  number: i + 1,
  pack: 'Phase 1 · Original Board',
  name: raw.name,
  difficulty: difficultyFor(i),
  rows: 8,
  cols: 8,
  obstacles: raw.obstacles ?? PHASE1_OBSTACLES,
  pieces: PIECE_IDS,
  solution: raw.solution,
  clues: raw.fixed,
}));

export const EXPERT_PACK = 'Black Block Expert';

const EXPERT: Level[] = EXPERT_RAW.map((raw, i) => ({
  id: `bb-${String(i + 1).padStart(2, '0')}`,
  number: ORIGINAL.length + i + 1,
  pack: EXPERT_PACK,
  name: `Black Block ${String(i + 1).padStart(2, '0')}`,
  difficulty: 'Expert',
  rows: 8,
  cols: 8,
  obstacles: raw.obstacles.map(([r, c, w, h]) => ({ r, c, w, h })),
  pieces: PIECE_IDS,
  solution: raw.solution.map(([id, r, c, w, h]) => ({ id, r, c, w, h })),
  clues: [],
}));

export const LEVELS: Level[] = [...ORIGINAL, ...EXPERT];
