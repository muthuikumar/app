import { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Loader2, Play, RotateCw, Timer, User } from 'lucide-react';
import type { Level, PieceId, PlacedMap, Placement } from '../../engine/types';
import { PIECE_IDS } from '../../engine/pieces';
import { api, ApiError, loadAttempt, saveAttempt, type PublicChallenge, type StoredAttempt } from '../../lib/api';
import type { Navigate } from '../../lib/router';
import { saveSession } from '../../lib/storage';
import GameScreen from '../GameScreen';
import { ActionButton, DifficultyMeter, Field, MiniBoard, PageShell, fmtClock } from '../ui';
import { ResultCard } from './ResultCard';
import { GMark } from '../brand/Logo';
import { saveReceived } from '../../lib/api';
import { usePlayer } from '../../lib/player';
import { UsernameForm } from '../auth/UsernameForm';

const toLevel = (ch: PublicChallenge): Level => ({
  id: `ch-${ch.shareId}`, number: 0, pack: 'Challenge', label: ch.creatorNickname ? `Challenge · by ${ch.creatorNickname}` : 'Friend challenge',
  name: ch.title || 'Friend challenge', difficulty: (ch.difficulty?.label ?? 'Expert') as Level['difficulty'], rows: ch.board.rows, cols: ch.board.cols,
  obstacles: ch.obstacles.map(({ r, c, w, h }) => ({ r, c, w, h })), pieces: PIECE_IDS, solution: [], clues: [],
});

const toList = (placed: PlacedMap): Placement[] => (Object.entries(placed) as [PieceId, NonNullable<PlacedMap[PieceId]>][]).map(([id, p]) => ({ id, ...p }));

interface Props { shareId: string; navigate: Navigate; muted: boolean; onToggleMute: () => void }

export default function ChallengeScreen({ shareId, navigate, muted, onToggleMute }: Props) {
  const [ch, setCh] = useState<PublicChallenge | null>(null);
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [attempt, setAttempt] = useState<StoredAttempt | null>(() => loadAttempt(shareId));
  const [playing, setPlaying] = useState(false);
  const { username, loaded } = usePlayer();
  const [starting, setStarting] = useState(false);

  const load = () => {
    setError(null);
    api.get(shareId).then((c) => { setCh(c); saveReceived(c); }).catch((e: ApiError) => setError({ message: e.message, status: e.status }));
  };
  useEffect(load, [shareId]);
  const level = useMemo(() => (ch ? toLevel(ch) : null), [ch]);

  const play = async (fresh: boolean) => {
    if (!level) return;
    if (attempt && !attempt.result && !fresh) { setPlaying(true); return; }
    setStarting(true);
    try {
      const a = await api.start(shareId, username ?? '');
      const stored = { attemptId: a.attemptId, nickname: username ?? '' };
      saveSession(level.id, null);
      saveAttempt(shareId, stored);
      setAttempt(stored);
      setPlaying(true);
    } catch (e) {
      setError({ message: e instanceof ApiError ? e.message : 'Could not start.', status: 0 });
    } finally { setStarting(false); }
  };

  if (error && !ch) return (
    <PageShell testid="challenge-screen" kicker="Challenge" title={error.status === 404 ? 'Challenge not found' : 'Could not load'} onBack={() => navigate('/')}>
      <div data-testid="challenge-error" className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-surface p-6 text-center">
        <p className="text-sm text-muted">{error.status === 404 ? 'This link is invalid or the challenge no longer exists.' : error.message}</p>
        <div className="mt-4 grid gap-2">
          {error.status !== 404 && <ActionButton testid="challenge-retry-button" variant="primary" onClick={load}>Try again</ActionButton>}
          <ActionButton testid="challenge-home-button" onClick={() => navigate('/')}>Go to GridDare</ActionButton>
        </div>
      </div>
    </PageShell>
  );
  if (!ch || !level) return (
    <div data-testid="challenge-loading" role="status" aria-label="Loading challenge" className="grid min-h-[100dvh] place-items-center"><GMark size={64} animated /></div>
  );

  if (playing && attempt) return (
    <GameScreen
      key={attempt.attemptId}
      level={level}
      isLast={false}
      autoStart
      muted={muted}
      onToggleMute={onToggleMute}
      onExit={() => setPlaying(false)}
      onNext={() => setPlaying(false)}
      onWin={() => undefined}
      requestHint={async (placed, locked) => api.hint(attempt.attemptId, toList(placed), locked)}
      requestReveal={async () => (await api.reveal(attempt.attemptId)).solution}
      renderWin={(info, actions) => (
        <ResultCard
          challenge={ch} attempt={attempt} info={info} placements={toList(info.placed)}
          onSaved={(a) => { saveAttempt(shareId, a); setAttempt(a); }}
          onRemix={() => navigate(`/create?remix=${shareId}`)}
          onHome={() => navigate('/')}
          onReplay={() => { actions.replay(); void play(true); }}
        />
      )}
    />
  );

  const done = attempt?.result;
  return (
    <PageShell testid="challenge-screen" kicker="You've been challenged" title={ch.title || 'Friend challenge'} onBack={() => navigate('/')}>
      <div data-testid="challenge-landing" className="anim-fade-up mx-auto mt-6 flex max-w-lg flex-col gap-4">
        <div className="flex gap-4 rounded-3xl border border-line bg-surface p-5">
          <MiniBoard obstacles={ch.obstacles} size="w-28" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm text-muted"><User className="h-4 w-4" /> <span data-testid="challenge-creator">{ch.creatorNickname || 'A GridDare player'}</span></div>
            {ch.message && <p data-testid="challenge-message" className="mt-2 text-sm italic text-slate-200">“{ch.message}”</p>}
            <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]">
              <span className="rounded-lg border border-lime/40 bg-lime/10 px-2 py-1 text-lime">Verified solvable</span>
              {ch.difficulty?.label && <span className="rounded-lg border border-line px-2 py-1 text-muted">{ch.solutionCount?.kind === 'exact' ? `${ch.solutionCount.value} solution${ch.solutionCount.value === 1 ? '' : 's'}` : 'many solutions'}</span>}
            </div>
            <div className="mt-3"><DifficultyMeter testid="challenge-difficulty" label={ch.difficulty?.label} compact /></div>
            {ch.creatorTimeMs != null && <div data-testid="challenge-creator-time" className="mt-2 text-xs text-orange-300">Creator solved it in {fmtClock(ch.creatorTimeMs)} — can you beat that?</div>}
          </div>
        </div>
        <ul className="grid gap-2 rounded-2xl border border-line bg-surface/60 p-4 text-sm text-slate-300">
          <li className="flex gap-2"><Play className="h-4 w-4 shrink-0 text-lime" /> Fill every open square with all eight coloured blocks. Black blocks are fixed.</li>
          <li className="flex gap-2"><RotateCw className="h-4 w-4 shrink-0 text-lime" /> Drag or tap to place, rotate 90°, undo and reset any time.</li>
          <li className="flex gap-2"><Lightbulb className="h-4 w-4 shrink-0 text-lime" /> Up to 3 hints. Any complete fit wins.</li>
          <li className="flex gap-2"><Timer className="h-4 w-4 shrink-0 text-lime" /> The timer starts when you tap Play and pauses while the app is in the background.</li>
        </ul>
        {done && (
          <div data-testid="challenge-already-solved" className="rounded-2xl border border-lime/40 bg-lime/5 p-4 text-sm">
            You solved this in <b>{fmtClock(done.elapsedMs)}</b> with {done.moves} moves and {done.hintsUsed} hints.
          </div>
        )}
        {loaded && !username ? (
          <UsernameForm heading="Pick a username to play" sub="One quick step — no email or password needed. It's how your result appears if you share it." />
        ) : username && <div data-testid="challenge-playing-as" className="text-center text-xs text-muted">Playing as <b className="font-mono text-lime">@{username}</b></div>}
        {error && <p className="text-sm text-red-400">{error.message}</p>}
        <ActionButton testid="play-now-button" variant="primary" onClick={() => play(!!done)} disabled={starting || !username}>
          {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-ink" />}
          {attempt && !done ? 'Continue playing' : done ? 'Play again' : 'Play now'}
        </ActionButton>
        <p className="text-center text-[11px] text-muted">No email login needed. Your username is only shown to the creator if you choose to share your result.</p>
      </div>
    </PageShell>
  );
}
