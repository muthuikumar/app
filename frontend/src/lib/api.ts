import type { PieceId, Placement, Rect } from '../engine/types';
import type { BlackPlacement } from '../engine/black';

const BASE = `${import.meta.env.REACT_APP_BACKEND_URL}/api`;
const GUEST_KEY = 'blockfit.v1.guest';
const ATTEMPTS_KEY = 'blockfit.v1.attempts';

export type CheckStatus = 'SOLVABLE' | 'UNSOLVABLE' | 'UNKNOWN_TIMEOUT' | 'INVALID';
export interface Difficulty { label: string | null; basis: string | null; estimated?: boolean }
export interface CheckResult {
  status: CheckStatus; layoutKey: string; error?: string;
  solutionCount?: number | null; countKind?: 'exact' | 'lower_bound' | 'unknown' | null;
  difficulty?: Difficulty; elapsedMs?: number;
}
export interface PublicChallenge {
  shareId: string; title: string; creatorNickname: string; message: string;
  board: { rows: number; cols: number }; blackPlacements: BlackPlacement[]; obstacles: (Rect & { id: string })[];
  difficulty: Difficulty | null; solutionCount: { value: number; kind: string } | null; remixOf: string | null; createdAt: string;
  creatorTimeMs: number | null;
}
export interface MyChallenge extends PublicChallenge {
  stats: { opens: number; starts: number; completions: number };
  consentedPlayers: { nickname: string; elapsedMs: number | null; hintsUsed: number | null }[];
}
export interface CompletionResult {
  valid: boolean; elapsedMs: number; serverElapsedMs: number; moves: number; hintsUsed: number; revealed: boolean;
  timingPolicy: string; challenge: { title: string; creatorNickname: string; shareId: string };
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}

export function guestToken(): string {
  let t = localStorage.getItem(GUEST_KEY);
  if (!t) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    t = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    localStorage.setItem(GUEST_KEY, t);
  }
  return t;
}

async function call<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Guest-Token': guestToken() },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Network problem — check your connection and try again.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const d = data?.detail;
    const msg = typeof d === 'string' ? d : d?.message ?? (Array.isArray(d) ? 'Invalid request.' : `Request failed (${res.status}).`);
    throw new ApiError(msg, res.status, typeof d === 'object' ? d?.status : undefined);
  }
  return data as T;
}

export const api = {
  check: (blackPlacements: BlackPlacement[]) => call<CheckResult>('/challenges/check', { blackPlacements }),
  publish: (body: { blackPlacements: BlackPlacement[]; nickname: string; title: string; message: string; remixOf: string | null; creatorTimeMs: number | null }) =>
    call<{ shareId: string; path: string; challenge: PublicChallenge }>('/challenges', body),
  get: (shareId: string) => call<PublicChallenge>(`/challenges/${encodeURIComponent(shareId)}`),
  mine: () => call<{ challenges: MyChallenge[] }>('/challenges/mine'),
  start: (shareId: string, nickname: string) => call<{ attemptId: string; maxHints: number }>(`/challenges/${encodeURIComponent(shareId)}/attempts`, { nickname }),
  hint: (attemptId: string, placements: Placement[], locked: PieceId[]) =>
    call<{ target: Placement; evict: PieceId[]; hintsLeft: number }>(`/attempts/${attemptId}/hint`, { placements, locked }),
  reveal: (attemptId: string) => call<{ solution: Placement[] }>(`/attempts/${attemptId}/reveal`, {}),
  complete: (attemptId: string, body: { placements: Placement[]; elapsedMs: number; moves: number; revealed: boolean }) =>
    call<CompletionResult>(`/attempts/${attemptId}/complete`, body),
  consent: (attemptId: string, shareConsent: boolean, nickname: string) => call<{ shareConsent: boolean }>(`/attempts/${attemptId}/consent`, { shareConsent, nickname }),
};

export interface StoredAttempt { attemptId: string; nickname: string; result?: CompletionResult }
const readAttempts = (): Record<string, StoredAttempt> => {
  try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}'); } catch { return {}; }
};
export const loadAttempt = (shareId: string): StoredAttempt | null => readAttempts()[shareId] ?? null;
export const saveAttempt = (shareId: string, a: StoredAttempt | null) => {
  const all = readAttempts();
  if (a) all[shareId] = a; else delete all[shareId];
  localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(all));
};

export const challengeUrl = (shareId: string) => `${window.location.origin}/challenge/${shareId}`;
