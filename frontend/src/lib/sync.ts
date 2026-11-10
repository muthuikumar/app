import { api, hasAuth } from './api';
import { loadProgress, saveProgress } from './storage';
import { loadDaily, saveDaily } from './daily';

export const SYNC_EVENT = 'griddare:synced';

/** Merges this device's progress with the account copy (signed-in only). */
export async function syncProgress() {
  if (!hasAuth()) return;
  try {
    const r = await api.sync({ progress: loadProgress(), daily: loadDaily() });
    saveProgress(r.progress);
    saveDaily(r.daily);
    window.dispatchEvent(new Event(SYNC_EVENT));
  } catch { /* offline: next win retries */ }
}
