import type { Level, Placement, Rect } from '../engine/types';
import { EXPERT_PACK, LEVELS } from '../engine/levels';

export interface DailyRecord { stars: number; time: number; moves: number }
export interface DailyState { streak: number; best: number; lastDate: string | null; days: Record<string, DailyRecord> }

const KEY = 'blockfit.v1.daily';
const DAY = 86400000;

export const todayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
const dayNumber = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / DAY);
const shiftKey = (key: string, days: number) => new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

// One of the 8 symmetries of the square board: k%4 quarter-turns, mirrored when k >= 4.
function transform<T extends Rect>(p: T, n: number, k: number): T {
  let q: T = { ...p };
  for (let i = 0; i < k % 4; i++) q = { ...q, r: q.c, c: n - q.r - q.h, w: q.h, h: q.w };
  return k >= 4 ? { ...q, c: n - q.c - q.w } : q;
}

/** Today's featured expert puzzle: cycles the expert pack and varies its orientation each round. */
export function dailyLevel(key = todayKey()): Level {
  const expert = LEVELS.filter((l) => l.pack === EXPERT_PACK);
  const n = dayNumber(key);
  const base = expert[n % expert.length];
  const k = Math.floor(n / expert.length) % 8;
  const size = base.rows;
  const label = new Date(`${key}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return {
    ...base,
    id: `daily-${key}`,
    number: 0,
    pack: 'Daily Puzzle',
    label: `Daily · ${label}`,
    name: 'Expert of the day',
    obstacles: base.obstacles.map((o) => transform(o, size, k)),
    solution: base.solution.map((s) => transform<Placement>(s, size, k)),
  };
}

export const loadDaily = (): DailyState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DailyState;
  } catch { /* corrupted */ }
  return { streak: 0, best: 0, lastDate: null, days: {} };
};

export const saveDaily = (d: DailyState) => {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage unavailable */ }
};

/** Streak still counts if the last solve was today or yesterday. */
export const currentStreak = (d: DailyState, key = todayKey()) =>
  d.lastDate === key || d.lastDate === shiftKey(key, -1) ? d.streak : 0;

export function recordDaily(d: DailyState, key: string, rec: DailyRecord): DailyState {
  const prev = d.days[key];
  const days = { ...d.days, [key]: prev ? { stars: Math.max(prev.stars, rec.stars), time: Math.min(prev.time, rec.time), moves: Math.min(prev.moves, rec.moves) } : rec };
  const streak = d.lastDate === key ? d.streak : d.lastDate === shiftKey(key, -1) ? d.streak + 1 : 1;
  const next = { streak, best: Math.max(d.best, streak), lastDate: key, days };
  saveDaily(next);
  return next;
}

export const msUntilTomorrow = () => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
};
