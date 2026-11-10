import type { Level, PieceId, PlacedMap, Placement, Rect } from '../engine/types';
import { PIECES } from '../engine/pieces';
import { cluePlacements, findHint, isRotated, isSolved, isValidPlacement } from '../engine/engine';

export const MAX_HINTS = 3;

export type MessageKind = 'info' | 'error' | 'success';

export interface GameState {
  level: Level;
  placed: PlacedMap;
  locked: PieceId[];
  rotated: Partial<Record<PieceId, boolean>>;
  selected: PieceId | null;
  history: PlacedMap[];
  moves: number;
  hintsUsed: number;
  solutionViewed: boolean;
  showSolution: boolean;
  solved: boolean;
  elapsed: number;
  started: boolean;
  lastHint: PieceId | null;
  errorTick: number;
  message: { text: string; kind: MessageKind };
}

export type SavedSession = Pick<GameState, 'placed' | 'locked' | 'rotated' | 'moves' | 'hintsUsed' | 'solutionViewed' | 'elapsed' | 'started'> & { levelId: string };

export type Action =
  | { type: 'LOAD'; level: Level; saved?: SavedSession | null }
  | { type: 'SELECT'; id: PieceId; quiet?: boolean }
  | { type: 'DESELECT' }
  | { type: 'ROTATE' }
  | { type: 'PLACE'; id: PieceId; rect: Rect }
  | { type: 'PICKUP'; id: PieceId }
  | { type: 'INVALID'; text?: string }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'REPLAY' }
  | { type: 'HINT' }
  | { type: 'APPLY_HINT'; target: Placement; evict: PieceId[] }
  | { type: 'SET_SOLUTION'; solution: Placement[] }
  | { type: 'TOGGLE_SOLUTION' }
  | { type: 'TICK' };

const INTRO = 'Drag a piece onto the board, or tap a piece then tap a square.';

export function initState(level: Level, saved?: SavedSession | null, autoStart = false): GameState {
  const base: GameState = {
    level, placed: cluePlacements(level), locked: [...level.clues], rotated: {}, selected: null, history: [],
    moves: 0, hintsUsed: 0, solutionViewed: false, showSolution: false, solved: false, elapsed: 0, started: false,
    lastHint: null, errorTick: 0, message: { text: INTRO, kind: 'info' },
  };
  base.started = autoStart;
  if (saved && saved.levelId === level.id) {
    const { levelId, ...rest } = saved;
    return { ...base, ...rest, message: { text: 'Welcome back — your board was saved.', kind: 'info' } };
  }
  return base;
}

const without = (placed: PlacedMap, ids: PieceId[]) => {
  const next = { ...placed };
  ids.forEach((id) => delete next[id]);
  return next;
};

export function reducer(s: GameState, a: Action): GameState {
  if (a.type === 'LOAD') return initState(a.level, a.saved);
  if (a.type === 'TICK') return s.started && !s.solved ? { ...s, elapsed: s.elapsed + 1 } : s;
  if (a.type === 'SET_SOLUTION') {
    return { ...s, level: { ...s.level, solution: a.solution }, showSolution: true, solutionViewed: s.solutionViewed || !s.solved, selected: null,
      message: { text: 'Solution preview — tap Hide to return to your board.', kind: 'info' } };
  }
  if (a.type === 'TOGGLE_SOLUTION') {
    const showSolution = !s.showSolution;
    return { ...s, showSolution, solutionViewed: s.solutionViewed || (showSolution && !s.solved), selected: null,
      message: { text: showSolution ? 'Solution preview — tap Hide to return to your board.' : 'Back to your board.', kind: 'info' } };
  }
  if (a.type === 'REPLAY') return initState(s.level);
  if (a.type === 'RESET') {
    // Clears the board but keeps hint usage, hint-locked pieces and the solution-viewed flag for this attempt.
    const fresh = initState(s.level);
    const hinted = s.locked.filter((id) => !s.level.clues.includes(id));
    const placed = { ...fresh.placed, ...Object.fromEntries(hinted.map((id) => [id, s.placed[id]])) };
    return { ...s, placed, history: [], selected: null, showSolution: false, solved: false, lastHint: null,
      message: { text: 'Board cleared. Hints used stay spent.', kind: 'info' } };
  }
  if (s.solved || s.showSolution) return s;

  switch (a.type) {
    case 'SELECT':
      if (s.locked.includes(a.id) || s.placed[a.id]) return s;
      return { ...s, selected: a.id, message: a.quiet ? s.message : { text: `${PIECES[a.id].name} selected — drop it on the board.`, kind: 'info' } };
    case 'DESELECT':
      return { ...s, selected: null };
    case 'ROTATE':
      if (!s.selected) return s;
      return { ...s, rotated: { ...s.rotated, [s.selected]: !s.rotated[s.selected] } };
    case 'INVALID':
      return { ...s, errorTick: s.errorTick + 1, message: { text: a.text ?? 'Blocked — that spot overlaps an obstacle or another piece.', kind: 'error' } };
    case 'PLACE': {
      if (s.locked.includes(a.id) || !isValidPlacement(s.level, s.placed, a.id, a.rect)) return reducer(s, { type: 'INVALID' });
      const placed = { ...s.placed, [a.id]: a.rect };
      const solved = isSolved(s.level, placed);
      return { ...s, placed, history: [...s.history, s.placed].slice(-60), selected: s.selected === a.id ? null : s.selected,
        rotated: { ...s.rotated, [a.id]: isRotated(a.id, a.rect) }, moves: s.moves + 1, started: true, solved,
        message: solved ? { text: 'Perfect fit! Puzzle complete.', kind: 'success' } : { text: 'Nice fit — keep going.', kind: 'info' } };
    }
    case 'PICKUP': {
      const rect = s.placed[a.id];
      if (!rect || s.locked.includes(a.id)) return s;
      return { ...s, placed: without(s.placed, [a.id]), history: [...s.history, s.placed].slice(-60), selected: a.id,
        rotated: { ...s.rotated, [a.id]: isRotated(a.id, rect) }, message: { text: `Picked up ${PIECES[a.id].name}.`, kind: 'info' } };
    }
    case 'UNDO': {
      if (!s.history.length) return s;
      return { ...s, placed: s.history[s.history.length - 1], history: s.history.slice(0, -1), selected: null, message: { text: 'Last move undone.', kind: 'info' } };
    }
    case 'HINT': {
      if (s.hintsUsed >= MAX_HINTS) return { ...s, message: { text: 'No hints left on this level.', kind: 'error' } };
      const hint = findHint(s.level, s.placed, s.locked);
      if (!hint) return { ...s, message: { text: 'Every piece is already where it belongs.', kind: 'info' } };
      return applyHint(s, hint.target, hint.evict);
    }
    case 'APPLY_HINT':
      return applyHint(s, a.target, a.evict);
  }
  return s;
}

function applyHint(s: GameState, target: Placement, evict: PieceId[]): GameState {
  const { id, ...rect } = target;
  const placed = { ...without(s.placed, [...evict, id]), [id]: rect };
  const solved = isSolved(s.level, placed);
  return { ...s, placed, locked: [...s.locked, id], history: [], hintsUsed: s.hintsUsed + 1, started: true, solved, lastHint: id,
    selected: s.selected && (s.selected === id || evict.includes(s.selected)) ? null : s.selected,
    rotated: { ...s.rotated, [id]: isRotated(id, rect) },
    message: solved ? { text: 'Perfect fit! Puzzle complete.', kind: 'success' }
      : { text: `Hint: ${PIECES[id].name} locked into place${evict.length ? ` (moved ${evict.join(', ')} back to the tray)` : ''}.`, kind: 'success' } };
}
