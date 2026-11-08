import { useEffect, useRef, useState } from 'react';
import { Loader2, Home, RotateCcw, Shuffle, Share2, Trophy } from 'lucide-react';
import type { Placement } from '../../engine/types';
import type { WinInfo } from '../GameScreen';
import { api, ApiError, challengeUrl, type CompletionResult, type PublicChallenge, type StoredAttempt } from '../../lib/api';
import { shareOrCopy } from '../../lib/router';
import { Modal } from '../Modal';
import { ActionButton, fmtClock } from '../ui';
import { GMark } from '../brand/Logo';

interface Props {
  challenge: PublicChallenge; attempt: StoredAttempt; info: WinInfo; placements: Placement[];
  onSaved: (a: StoredAttempt) => void; onRemix: () => void; onHome: () => void; onReplay: () => void;
}

const Stat = ({ label, value, testid }: { label: string; value: string | number; testid: string }) => (
  <div className="rounded-xl border border-line bg-raised px-2 py-2.5">
    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</div>
    <div data-testid={testid} className="font-mono text-lg font-bold">{value}</div>
  </div>
);

export const ResultCard = ({ challenge, attempt, info, placements, onSaved, onRemix, onHome, onReplay }: Props) => {
  const [result, setResult] = useState<CompletionResult | null>(attempt.result ?? null);
  const [error, setError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [consentSaved, setConsentSaved] = useState(false);
  const [status, setStatus] = useState('');
  const sent = useRef(false);

  const submit = () => {
    setError(null);
    api.complete(attempt.attemptId, { placements, elapsedMs: info.time * 1000, moves: info.moves, revealed: info.solutionViewed })
      .then((r) => { setResult(r); onSaved({ ...attempt, result: r }); })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Could not save your result.'));
  };
  useEffect(() => { if (!sent.current && !attempt.result) { sent.current = true; submit(); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const who = challenge.creatorNickname ? `${challenge.creatorNickname}'s` : 'your';
  const share = async () => {
    if (!result) return;
    const url = challengeUrl(challenge.shareId);
    const text = `I solved ${who} GridDare puzzle in ${fmtClock(result.elapsedMs)}${result.hintsUsed ? ` with ${result.hintsUsed} hint${result.hintsUsed > 1 ? 's' : ''}` : ''}. Your turn: ${url}`;
    const o = await shareOrCopy({ title: 'GridDare result', text, url });
    setStatus(o === 'copied' ? 'Result copied — paste it to whoever you like.' : o === 'shared' ? 'Shared!' : o === 'failed' ? 'Could not copy.' : '');
  };
  const saveConsent = async (value: boolean) => {
    setConsent(value);
    try { await api.consent(attempt.attemptId, value, attempt.nickname); setConsentSaved(true); } catch { setConsentSaved(false); }
  };

  return (
    <Modal testid="challenge-result-card">
      <div className="flex items-center justify-between">
        <GMark size={26} />
        <Trophy className="h-9 w-9 text-amber-400" />
        <span className="w-[26px]" />
      </div>
      <div className="mt-2 font-display text-[10px] font-bold uppercase tracking-[0.25em] text-lime">{challenge.title || 'Friend challenge'}</div>
      <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Challenge completed!</h2>
      <p className="mt-1 text-sm font-medium text-lime">Dare someone else.</p>
      <p className="mt-1 text-xs text-muted">Puzzle by {challenge.creatorNickname || 'a GridDare player'}</p>
      {!result && !error && <div data-testid="result-saving" className="my-6 flex justify-center text-muted"><Loader2 className="h-6 w-6 animate-spin" /></div>}
      {error && (
        <div data-testid="result-error" className="my-4 text-sm text-red-400">{error}
          <button type="button" data-testid="result-retry-button" onClick={submit} className="ml-2 font-bold underline">Retry</button>
        </div>
      )}
      {result && (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Time" value={fmtClock(result.elapsedMs)} testid="result-time" />
            <Stat label="Moves" value={result.moves} testid="result-moves" />
            <Stat label="Hints" value={result.hintsUsed} testid="result-hints" />
          </div>
          <p className="mt-2 text-[11px] text-muted">{result.revealed ? 'Solution was revealed. ' : ''}Friendly guest time (unverified). {result.timingPolicy.split('.')[0]}.</p>
          {challenge.creatorNickname && (
            <label className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-300">
              <input type="checkbox" data-testid="result-consent-checkbox" checked={consent} onChange={(e) => saveConsent(e.target.checked)} className="h-4 w-4 accent-lime" />
              Let {challenge.creatorNickname} see my nickname{attempt.nickname ? ` “${attempt.nickname}”` : ''} with this result{consentSaved ? ' ✓' : ''}
            </label>
          )}
        </>
      )}
      <div className="mt-4 grid gap-2">
        <ActionButton testid="share-result-button" variant="primary" onClick={share} disabled={!result}><Share2 className="h-4 w-4" /> Share result</ActionButton>
        <ActionButton testid="remix-button" variant="orange" onClick={onRemix}><Shuffle className="h-4 w-4" /> Remix &amp; challenge back</ActionButton>
        <div className="grid grid-cols-2 gap-2">
          <ActionButton testid="result-replay-button" onClick={onReplay}><RotateCcw className="h-4 w-4" /> Play again</ActionButton>
          <ActionButton testid="result-home-button" onClick={onHome}><Home className="h-4 w-4" /> More puzzles</ActionButton>
        </div>
      </div>
      <p data-testid="result-share-status" role="status" className="mt-2 min-h-[16px] text-xs text-lime">{status}</p>
    </Modal>
  );
};
