import { useSyncExternalStore } from 'react';
import { api } from './api';

interface PlayerState { username: string | null; loaded: boolean }

let state: PlayerState = { username: null, loaded: false };
const subs = new Set<() => void>();
const set = (s: Partial<PlayerState>) => { state = { ...state, ...s }; subs.forEach((f) => f()); };

export const setUsername = (username: string | null) => set({ username, loaded: true });

export const refreshPlayer = async () => {
  try { setUsername((await api.me()).username); } catch { set({ loaded: true }); }
};

const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
export const usePlayer = () => useSyncExternalStore(subscribe, () => state);
