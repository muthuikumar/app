import { useState } from 'react';
import { Copy, ExternalLink, LayoutGrid, Loader2, MessageCircle, Plus, Send, Share2 } from 'lucide-react';
import type { BlackPlacement } from '../../engine/black';
import { api, ApiError, challengeUrl, type PublicChallenge } from '../../lib/api';
import { copyText, shareOrCopy, whatsappUrl, type Navigate } from '../../lib/router';
import { ActionButton, DifficultyMeter, Field, MiniBoard, fmtClock } from '../ui';
import { usePlayer } from '../../lib/player';
import { UsernameForm } from '../auth/UsernameForm';

export const PublishPanel = ({ blackPlacements, remixOf, testTimeMs, onPublished }: {
  blackPlacements: BlackPlacement[]; remixOf: string | null; testTimeMs: number | null; onPublished: (r: { shareId: string; challenge: PublicChallenge }) => void;
}) => {
  const [showTime, setShowTime] = useState(true);
  const { username } = usePlayer();
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });

  const publish = async () => {
    setState({ busy: true });
    try {
      onPublished(await api.publish({ blackPlacements, nickname: username ?? '', title, message, remixOf, creatorTimeMs: showTime ? testTimeMs : null }));
    } catch (e) {
      setState({ busy: false, error: e instanceof ApiError ? e.message : 'Publishing failed — try again.' });
    }
  };

  return (
    <div data-testid="publish-panel" className="anim-fade-up flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="font-display text-lg font-extrabold">Create challenge</div>
      {!username || renaming ? (
        <UsernameForm heading={username ? 'Change your username' : 'Create your user ID first'} initial={username ?? ''}
          sub="Needed before you challenge anyone. Friends see the dare as from @you. No email required."
          onDone={() => setRenaming(false)} onCancel={username ? () => setRenaming(false) : undefined} />
      ) : (
        <div data-testid="publish-as" className="flex items-center justify-between rounded-xl border border-line bg-raised px-3 py-2.5 text-sm">
          <span>Daring as <b data-testid="publish-username" className="font-mono text-lime">@{username}</b></span>
          <button type="button" data-testid="publish-change-username-button" onClick={() => setRenaming(true)} className="text-xs font-semibold text-muted hover:text-lime">Change</button>
        </div>
      )}
      <Field label="Challenge title (optional)" value={title} onChange={setTitle} max={48} testid="publish-title-input" placeholder="Beat My Brain" />
      <Field label="Message (optional)" value={message} onChange={setMessage} max={160} testid="publish-message-input" multiline placeholder="Bet you can't solve this one!" />
      {testTimeMs != null && (
        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input type="checkbox" data-testid="publish-show-time-checkbox" checked={showTime} onChange={(e) => setShowTime(e.target.checked)} className="h-4 w-4 accent-lime" />
          Show my test time ({fmtClock(testTimeMs)}) to friends as a target
        </label>
      )}
      {state.error && <p data-testid="publish-error" className="text-sm text-red-400">{state.error}</p>}
      <ActionButton testid="publish-button" variant="primary" onClick={publish} disabled={state.busy || !username || renaming}>
        {state.busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Verifying & creating link…</> : <><Send className="h-4 w-4" /> Challenge a Friend</>}
      </ActionButton>
      <p className="text-[11px] text-muted">The server re-checks the layout before publishing. Published challenges can't be edited. Don't include personal info.</p>
    </div>
  );
};

export const SharePanel = ({ shareId, challenge, navigate, onCreateAnother }: { shareId: string; challenge: PublicChallenge; navigate: Navigate; onCreateAnother: () => void }) => {
  const url = challengeUrl(shareId);
  const text = `I made a GridDare puzzle for you${challenge.title ? ` — “${challenge.title}”` : ''}. Can you solve it? ${url}`;
  const [status, setStatus] = useState('');
  const say = (o: string) => setStatus(o === 'copied' ? 'Link copied to clipboard.' : o === 'shared' ? 'Shared!' : o === 'failed' ? 'Copy failed — select the link and copy it manually.' : '');

  return (
    <div data-testid="share-panel" className="mx-auto mt-6 flex max-w-lg flex-col gap-4">
      <div className="flex items-center gap-4 rounded-3xl border border-lime/40 bg-lime/5 p-5">
        <MiniBoard obstacles={challenge.obstacles} size="w-20" />
        <div className="min-w-0">
          <div className="font-display text-xl font-extrabold">{challenge.title || 'Your challenge'}</div>
          <div className="text-xs text-muted">Verified solvable by the solver</div>
          <div className="mt-2"><DifficultyMeter testid="share-difficulty" label={challenge.difficulty?.label} compact /></div>
        </div>
      </div>
      <div className="rounded-2xl border border-line bg-raised p-3">
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">Public link</div>
        <div data-testid="share-url" className="select-all break-all font-mono text-sm text-lime">{url}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <ActionButton testid="share-native-button" variant="primary" onClick={async () => say(await shareOrCopy({ title: 'GridDare challenge', text, url }))}><Share2 className="h-4 w-4" /> Share</ActionButton>
        <ActionButton testid="share-copy-button" onClick={async () => say(await copyText(url))}><Copy className="h-4 w-4" /> Copy link</ActionButton>
        <ActionButton testid="share-whatsapp-button" href={whatsappUrl(text)}><MessageCircle className="h-4 w-4" /> WhatsApp</ActionButton>
        <ActionButton testid="share-open-button" onClick={() => navigate(`/challenge/${shareId}`)}><ExternalLink className="h-4 w-4" /> Open</ActionButton>
      </div>
      <p data-testid="share-status" role="status" className="min-h-[18px] text-center text-xs text-lime">{status}</p>
      <p className="text-center text-[11px] text-muted">Nothing is sent automatically — you choose who gets the link.</p>
      <div className="grid grid-cols-2 gap-2">
        <ActionButton testid="create-another-button" onClick={onCreateAnother}><Plus className="h-4 w-4" /> Create another</ActionButton>
        <ActionButton testid="go-my-challenges-button" onClick={() => navigate('/mine')}><LayoutGrid className="h-4 w-4" /> My challenges</ActionButton>
      </div>
    </div>
  );
};
