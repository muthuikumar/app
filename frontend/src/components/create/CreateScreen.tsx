import { useEffect, useState } from 'react';
import { RotateCw, ShieldCheck, Trash2, Undo2, RotateCcw, Loader2, Gamepad2 } from 'lucide-react';
import { BLACK_DEFS, BLACK_IDS, layoutKey, placementIssue, toList, type BlackId, type BlackMap, type BlackPlacement, type BlackRotation } from '../../engine/black';
import { api, ApiError, type CheckResult, type PublicChallenge } from '../../lib/api';
import type { Navigate } from '../../lib/router';
import { sfx } from '../../lib/sound';
import { ActionButton, PageShell, fmtClock } from '../ui';
import GameScreen from '../GameScreen';
import { saveSession } from '../../lib/storage';
import { TestWinModal, testLevel } from './TestPlay';
import { CreateBoard } from './CreateBoard';
import { CheckPanel } from './CheckPanel';
import { PublishPanel, SharePanel } from './PublishPanel';

type CheckState = { phase: 'idle' } | { phase: 'checking'; key: string } | { phase: 'done'; result: CheckResult } | { phase: 'error'; message: string; key: string };

const Tool = ({ testid, label, onClick, disabled, children }: { testid: string; label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) => (
  <button type="button" data-testid={testid} onClick={onClick} disabled={disabled}
    className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-line bg-raised text-[10px] font-bold uppercase tracking-wider text-slate-200 transition-[background-color,transform,opacity] duration-150 hover:bg-line active:scale-95 disabled:pointer-events-none disabled:opacity-35">
    {children}<span>{label}</span>
  </button>
);

export default function CreateScreen({ remixId, navigate, muted, onToggleMute }: { remixId: string | null; navigate: Navigate; muted: boolean; onToggleMute: () => void }) {
  const [placements, setPlacements] = useState<BlackMap>({});
  const [history, setHistory] = useState<BlackMap[]>([]);
  const [selected, setSelected] = useState<BlackId | null>(null);
  const [trayRot, setTrayRot] = useState<Record<BlackId, BlackRotation>>({ K1: 0, K2: 0, K3: 0 });
  const [note, setNote] = useState<{ text: string; error?: boolean }>({ text: 'Drag K1, K2 and K3 onto the board, or tap a block then tap a square.' });
  const [check, setCheck] = useState<CheckState>({ phase: 'idle' });
  const [remix, setRemix] = useState<PublicChallenge | null>(null);
  const [published, setPublished] = useState<{ shareId: string; challenge: PublicChallenge } | null>(null);
  const [testing, setTesting] = useState(0);
  const [testRun, setTestRun] = useState<{ key: string; seconds: number } | null>(null);

  useEffect(() => {
    if (!remixId) return;
    let ignore = false;
    api.get(remixId).then((ch) => {
      if (ignore) return;
      setRemix(ch);
      setPlacements(Object.fromEntries(ch.blackPlacements.map((p) => [p.pieceId, p])) as BlackMap);
      setHistory([]);
      setNote({ text: `Remixing “${ch.title || 'a friend’s challenge'}” — move the black blocks, then check again.` });
    }).catch(() => { if (!ignore) setNote({ text: 'Could not load the challenge to remix — starting from a blank board.', error: true }); });
    return () => { ignore = true; };
  }, [remixId]);

  const key = layoutKey(placements);
  const count = toList(placements).length;
  // A check result only counts for the exact layout it was computed for; any move invalidates it.
  const result = check.phase === 'done' && check.result.layoutKey === key ? check.result : null;

  const commit = (next: BlackMap, msg: string) => {
    setHistory((h) => [...h, placements].slice(-50));
    setPlacements(next);
    setNote({ text: msg });
  };
  const place = (p: BlackPlacement) => { commit({ ...placements, [p.pieceId]: p }, `${p.pieceId} placed. ${count + (placements[p.pieceId] ? 0 : 1)}/3 on the board.`); sfx.place(); };
  const remove = (id: BlackId) => { const n = { ...placements }; delete n[id]; commit(n, `${id} returned to the tray.`); sfx.pick(); };
  const invalid = (msg: string) => { setNote({ text: msg, error: true }); sfx.error(); };

  const rotate = () => {
    if (!selected || !BLACK_DEFS[selected].rotatable) return;
    const cur = placements[selected];
    if (!cur) { setTrayRot((t) => ({ ...t, [selected]: t[selected] ? 0 : 90 })); sfx.rotate(); return; }
    const next: BlackPlacement = { ...cur, rotation: cur.rotation ? 0 : 90 };
    const issue = placementIssue(next, placements);
    if (issue) invalid(`Can't rotate here: ${issue}`); else { commit({ ...placements, [selected]: next }, `${selected} rotated.`); sfx.rotate(); }
  };
  const nudge = (dr: number, dc: number) => {
    const cur = selected && placements[selected];
    if (!cur) return;
    const next = { ...cur, row: cur.row + dr, col: cur.col + dc };
    const issue = placementIssue(next, placements);
    if (issue) invalid(issue); else commit({ ...placements, [cur.pieceId]: next }, `${cur.pieceId} moved.`);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (testing || (e.target as HTMLElement).closest('input,textarea')) return;
      const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (moves[e.key]) { e.preventDefault(); nudge(...moves[e.key]); }
      else if (e.key === 'r' || e.key === 'R') rotate();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selected && placements[selected]) remove(selected);
      else if (['1', '2', '3'].includes(e.key)) setSelected(`K${e.key}` as BlackId);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const runCheck = async () => {
    const k = key;
    setCheck({ phase: 'checking', key: k });
    try { setCheck({ phase: 'done', result: await api.check(toList(placements)) }); }
    catch (e) { setCheck({ phase: 'error', message: e instanceof ApiError ? e.message : 'Check failed.', key: k }); }
  };

  const reset = () => { commit({}, 'Board cleared.'); setSelected(null); };
  const undo = () => { if (!history.length) return; setPlacements(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); setNote({ text: 'Last change undone.' }); sfx.undo(); };

  if (published) return (
    <PageShell testid="create-screen" kicker="Challenge published" title="Share it with a friend" onBack={() => navigate('/')}>
      <SharePanel shareId={published.shareId} challenge={published.challenge} navigate={navigate} onCreateAnother={() => { setPublished(null); setPlacements({}); setHistory([]); setCheck({ phase: 'idle' }); setRemix(null); }} />
    </PageShell>
  );

  const checking = check.phase === 'checking' && check.key === key;
  const testTimeMs = testRun && testRun.key === key ? testRun.seconds * 1000 : null;

  if (testing && result?.status === 'SOLVABLE') {
    const level = testLevel(placements);
    return (
      <GameScreen
        key={`${level.id}-${testing}`}
        level={level}
        isLast={false}
        autoStart
        noAssist
        muted={muted}
        onToggleMute={onToggleMute}
        onExit={() => setTesting(0)}
        onNext={() => setTesting(0)}
        onWin={(info) => setTestRun((prev) => ({ key, seconds: prev && prev.key === key ? Math.min(prev.seconds, info.time) : info.time }))}
        renderWin={(info) => (
          <TestWinModal seconds={info.time} moves={info.moves} onBack={() => setTesting(0)}
            onPublish={() => { setTesting(0); setTimeout(() => document.querySelector('[data-testid="publish-panel"]')?.scrollIntoView({ behavior: 'smooth' }), 50); }} />
        )}
      />
    );
  }
  return (
    <PageShell testid="create-screen" kicker={remix ? 'Remix & challenge back' : 'Create & challenge'} title="Design your puzzle" onBack={() => navigate('/')}>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span data-testid="placement-count" className="rounded-lg border border-line bg-raised px-2.5 py-1 font-mono text-xs font-bold">{count}/3 placed</span>
            <span className="text-xs text-muted">Arrow keys move · R rotates</span>
          </div>
          <p data-testid="create-message" role="status" className={`mb-2 min-h-[20px] text-center text-xs font-medium ${note.error ? 'text-red-400' : 'text-muted'}`}>{note.text}</p>
          <CreateBoard placements={placements} selected={selected} trayRot={trayRot} disabled={checking}
            onSelect={setSelected} onPlace={place} onRemove={remove} onInvalid={invalid} />
          <div className="mx-auto mt-3 flex max-w-[460px] gap-1.5">
            <Tool testid="create-rotate-button" label="Rotate" onClick={rotate} disabled={!selected || !BLACK_DEFS[selected].rotatable}><RotateCw className="h-4 w-4" /></Tool>
            <Tool testid="create-remove-button" label="Remove" onClick={() => selected && remove(selected)} disabled={!selected || !placements[selected]}><Trash2 className="h-4 w-4" /></Tool>
            <Tool testid="create-undo-button" label="Undo" onClick={undo} disabled={!history.length}><Undo2 className="h-4 w-4" /></Tool>
            <Tool testid="create-reset-button" label="Reset" onClick={reset} disabled={!count}><RotateCcw className="h-4 w-4" /></Tool>
          </div>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6">
          <button type="button" data-testid="check-puzzle-button" onClick={runCheck} disabled={count < 3 || checking}
            className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-lime px-5 text-base font-extrabold text-ink shadow-[0_10px_30px_rgba(200,245,66,.25)] transition-[transform,background-color,opacity] duration-150 hover:bg-lime/90 active:scale-[.98] disabled:opacity-40 disabled:shadow-none">
            {checking ? <><Loader2 className="h-5 w-5 animate-spin" /> Checking…</> : <><ShieldCheck className="h-5 w-5" /> Check Puzzle</>}
          </button>
          {count < 3 && <p className="-mt-2 text-center text-xs text-muted">Place all three black blocks to enable Check.</p>}
          <CheckPanel check={check} current={key} result={result} onRetry={runCheck} />
          {result?.status === 'SOLVABLE' && (
            <div data-testid="test-puzzle-panel" className="rounded-2xl border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold">Test my puzzle</div>
                  <div className="text-xs text-muted">{testTimeMs != null ? <span data-testid="test-result" className="text-lime">You solved it in {fmtClock(testTimeMs)}</span> : 'Optional — play it yourself before sharing.'}</div>
                </div>
                <ActionButton testid="test-puzzle-button" variant="orange" onClick={() => { saveSession(testLevel(placements).id, null); setTesting((t) => t + 1); }}>
                  <Gamepad2 className="h-4 w-4" /> {testTimeMs != null ? 'Test again' : 'Play test'}
                </ActionButton>
              </div>
            </div>
          )}
          {result?.status === 'SOLVABLE' && (
            <PublishPanel blackPlacements={toList(placements)} remixOf={remix?.shareId ?? null} testTimeMs={testTimeMs} onPublished={(r) => setPublished(r)} />
          )}
          <div className="rounded-2xl border border-line bg-surface/60 p-4 text-xs leading-relaxed text-muted">
            <b className="text-slate-200">How it works:</b> {BLACK_IDS.join(', ')} are the real black blocks (1×3, 1×2, 1×1). Check runs a complete exact-cover search on the server to prove all eight coloured blocks can fill the other 58 squares. Only verified layouts can be published.
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
