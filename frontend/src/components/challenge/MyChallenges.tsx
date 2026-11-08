import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, Loader2, Play, Plus, Share2, Trophy, Users } from 'lucide-react';
import { api, ApiError, challengeUrl, loadAttempt, loadReceived, type MyChallenge, type ReceivedChallenge } from '../../lib/api';
import { shareOrCopy, type Navigate } from '../../lib/router';
import { ActionButton, MiniBoard, PageShell, fmtClock } from '../ui';

const Item = ({ c, navigate }: { c: MyChallenge; navigate: Navigate }) => {
  const [status, setStatus] = useState('');
  const share = async () => {
    const url = challengeUrl(c.shareId);
    const o = await shareOrCopy({ title: 'GridDare challenge', text: `I made a GridDare puzzle for you${c.title ? ` — “${c.title}”` : ''}. Can you solve it? ${url}`, url });
    setStatus(o === 'copied' ? 'Link copied' : o === 'shared' ? 'Shared' : '');
  };
  return (
    <div data-testid={`my-challenge-${c.shareId}`} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex gap-3">
        <MiniBoard obstacles={c.obstacles} size="w-16" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold">{c.title || 'Untitled challenge'}</div>
          <div className="text-xs text-muted">{new Date(c.createdAt).toLocaleDateString()} · {c.difficulty?.label ? `est. ${c.difficulty.label}` : 'not assessed'}{c.remixOf ? ' · remix' : ''}</div>
          <div className="mt-2 flex gap-3 font-mono text-xs text-slate-300">
            <span className="flex items-center gap-1" title="Opens"><Eye className="h-3.5 w-3.5" /><span data-testid="stat-opens">{c.stats.opens}</span></span>
            <span className="flex items-center gap-1" title="Starts"><Play className="h-3.5 w-3.5" /><span data-testid="stat-starts">{c.stats.starts}</span></span>
            <span className="flex items-center gap-1" title="Completions"><Trophy className="h-3.5 w-3.5" /><span data-testid="stat-completions">{c.stats.completions}</span></span>
          </div>
        </div>
      </div>
      {c.consentedPlayers.length > 0 && (
        <div className="rounded-xl bg-raised p-2 text-xs">
          <div className="mb-1 flex items-center gap-1 font-semibold text-muted"><Users className="h-3.5 w-3.5" /> Solved by (shared with consent)</div>
          {c.consentedPlayers.map((p, i) => (
            <div key={i} className="flex justify-between font-mono"><span>{p.nickname}</span><span>{p.elapsedMs != null ? fmtClock(p.elapsedMs) : '—'} · {p.hintsUsed ?? 0} hints</span></div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <ActionButton testid={`my-share-${c.shareId}`} onClick={share}><Share2 className="h-4 w-4" /> {status || 'Share again'}</ActionButton>
        <ActionButton testid={`my-open-${c.shareId}`} onClick={() => navigate(`/challenge/${c.shareId}`)}>Open</ActionButton>
      </div>
    </div>
  );
};

export default function MyChallenges({ navigate }: { navigate: Navigate }) {
  const [items, setItems] = useState<MyChallenge[] | null>(null);
  const [tab, setTab] = useState<'created' | 'received'>('created');
  const mineIds = new Set((items ?? []).map((c) => c.shareId));
  const received = loadReceived().filter((r) => !mineIds.has(r.shareId));
  const [error, setError] = useState<string | null>(null);
  const load = () => { setError(null); api.mine().then((r) => setItems(r.challenges)).catch((e: ApiError) => setError(e.message)); };
  useEffect(load, []);

  return (
    <PageShell testid="my-challenges-screen" kicker="Create & challenge" title="My challenges" onBack={() => navigate('/')}>
      <div role="tablist" className="mt-3 inline-flex rounded-xl border border-line bg-surface p-1">
        {(['created', 'received'] as const).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} data-testid={`tab-${t}`} onClick={() => setTab(t)}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold capitalize transition-colors ${tab === t ? 'bg-lime text-ink' : 'text-muted hover:text-slate-100'}`}>
            {t}{t === 'received' && received.length ? ` · ${received.length}` : ''}
          </button>
        ))}
      </div>
      {tab === 'received' ? <ReceivedList items={received} navigate={navigate} /> : (<>
      <p className="mt-3 text-xs text-muted">Challenges published from this browser. Stats are anonymous counts; nicknames appear only when players opt in.</p>
      <div className="mt-5">
        {error && <div data-testid="my-challenges-error" className="rounded-2xl border border-red-500/40 p-4 text-sm text-red-300">{error} <button type="button" onClick={load} className="font-bold underline">Retry</button></div>}
        {!items && !error && <div data-testid="my-challenges-loading" className="grid place-items-center py-16 text-muted"><Loader2 className="h-7 w-7 animate-spin" /></div>}
        {items && items.length === 0 && (
          <div data-testid="my-challenges-empty" className="mx-auto max-w-sm rounded-3xl border border-line bg-surface p-6 text-center">
            <p className="text-sm text-muted">You haven't published any challenges yet.</p>
            <div className="mt-4"><ActionButton testid="empty-create-button" variant="primary" onClick={() => navigate('/create')}><Plus className="h-4 w-4" /> Create a challenge</ActionButton></div>
          </div>
        )}
        {items && items.length > 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map((c) => <Item key={c.shareId} c={c} navigate={navigate} />)}</div>}
      </div>
      </>)}
    </PageShell>
  );
}

const ReceivedList = ({ items, navigate }: { items: ReceivedChallenge[]; navigate: Navigate }) => (
  <div className="mt-5">
    <p className="mb-3 text-xs text-muted">Challenges you opened from a shared link on this device.</p>
    {items.length === 0 ? (
      <div data-testid="received-empty" className="mx-auto max-w-sm rounded-3xl border border-line bg-surface p-6 text-center text-sm text-muted">
        No challenges received yet. When a friend sends you a GridDare link, it will show up here.
      </div>
    ) : (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((r) => {
          const res = loadAttempt(r.shareId)?.result;
          return (
            <div key={r.shareId} data-testid={`received-${r.shareId}`} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <MiniBoard obstacles={r.obstacles} size="w-16" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{r.title || 'Friend challenge'}</div>
                <div className="text-xs text-muted">from {r.creatorNickname || 'a GridDare player'}{r.difficulty?.label ? ` · est. ${r.difficulty.label}` : ''}</div>
                <div data-testid={`received-status-${r.shareId}`} className={`mt-1 text-xs font-semibold ${res ? 'text-lime' : 'text-amber-300'}`}>
                  {res ? <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Solved in {fmtClock(res.elapsedMs)}</span> : 'Not solved yet'}
                </div>
                <button type="button" data-testid={`received-open-${r.shareId}`} onClick={() => navigate(`/challenge/${r.shareId}`)}
                  className="mt-2 min-h-[36px] rounded-lg border border-line bg-raised px-3 text-xs font-bold transition-colors hover:bg-line">{res ? 'Play again' : 'Play'}</button>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);
