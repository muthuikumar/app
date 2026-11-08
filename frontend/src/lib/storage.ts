import type { SavedSession } from '../game/state';
import { LEVELS } from '../engine/levels';

export interface LevelRecord { completed: boolean; stars: number; bestTime: number; bestMoves: number }
export interface Progress { levels: Record<string, LevelRecord>; lastLevel: number }

const KEY_PROGRESS = 'blockfit.v1.progress';
const KEY_SESSION = 'blockfit.v1.session';
const KEY_MUTED = 'blockfit.v1.muted';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or disabled */ }
};

export const loadProgress = (): Progress => {
  const p = read<Progress>(KEY_PROGRESS, { levels: {}, lastLevel: 0 });
  return { levels: p.levels ?? {}, lastLevel: Math.min(Math.max(0, p.lastLevel ?? 0), LEVELS.length - 1) };
};
export const saveProgress = (p: Progress) => write(KEY_PROGRESS, p);

type Sessions = Record<string, SavedSession>;
export const loadSession = (levelId: string) => read<Sessions>(KEY_SESSION, {})[levelId] ?? null;
export const saveSession = (levelId: string, s: SavedSession | null) => {
  const all = read<Sessions>(KEY_SESSION, {});
  if (levelId.startsWith('daily-')) Object.keys(all).forEach((k) => k.startsWith('daily-') && k !== levelId && delete all[k]);
  if (s) all[levelId] = s; else delete all[levelId];
  write(KEY_SESSION, all);
};

export const loadMuted = () => read<boolean>(KEY_MUTED, false);
export const saveMuted = (m: boolean) => write(KEY_MUTED, m);

export const isUnlocked = (p: Progress, index: number) => index === 0 || !!p.levels[LEVELS[index - 1].id]?.completed;

export function recordWin(p: Progress, levelId: string, stars: number, time: number, moves: number): Progress {
  const prev = p.levels[levelId];
  const rec: LevelRecord = prev
    ? { completed: true, stars: Math.max(prev.stars, stars), bestTime: Math.min(prev.bestTime, time), bestMoves: Math.min(prev.bestMoves, moves) }
    : { completed: true, stars, bestTime: time, bestMoves: moves };
  return { ...p, levels: { ...p.levels, [levelId]: rec } };
}

export const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
