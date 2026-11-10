import { useEffect, useState } from 'react';

export type Navigate = (to: string) => void;

/** Minimal history-based router: deep links like /challenge/:id work on reload. */
export function useRoute() {
  const current = () => window.location.pathname + window.location.search;
  const [path, setPath] = useState(current);
  useEffect(() => {
    const onPop = () => setPath(current());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate: Navigate = (to) => { go(to); window.scrollTo(0, 0); };
  const url = new URL(path, window.location.origin);
  return { pathname: url.pathname, params: url.searchParams, navigate };
}

/** Navigates from anywhere (incl. Clerk); every useRoute() re-renders via popstate. */
export const go = (to: string, replace = false) => {
  window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
};

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Web Share API with clipboard fallback. Only runs on an explicit user tap. */
export async function shareOrCopy(data: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  if (navigator.share) {
    try { await navigator.share(data); return 'shared'; }
    catch (e) { if ((e as DOMException).name === 'AbortError') return 'cancelled'; }
  }
  return copyText(`${data.text}`.includes(data.url) ? data.text : `${data.text} ${data.url}`);
}

export async function copyText(text: string): Promise<ShareOutcome> {
  try { await navigator.clipboard.writeText(text); return 'copied'; }
  catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok ? 'copied' : 'failed';
  }
}

export const whatsappUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
