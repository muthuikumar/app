export type PieceId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface Rect { r: number; c: number; w: number; h: number }

export interface Placement extends Rect { id: PieceId }

export interface PieceDef { id: PieceId; name: string; w: number; h: number }

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Easy' | 'Medium' | 'Hard';

/** A level is self-contained: board size, obstacles, pieces, solution and starter clues. */
export interface Level {
  id: string;
  number: number;
  pack: string;
  name: string;
  /** Optional display label overriding "Level NN" (e.g. daily puzzles). */
  label?: string;
  difficulty: Difficulty;
  rows: number;
  cols: number;
  obstacles: Rect[];
  pieces: PieceId[];
  solution: Placement[];
  clues: PieceId[];
}

export type PlacedMap = Partial<Record<PieceId, Rect>>;
