import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Level, PieceId, PlacedMap, Placement } from '../engine/types';
import { initState, reducer } from '../game/state';
import { useDrag } from '../game/useDrag';
import { filledCellCount, openCellCount, solutionMap, starsFor } from '../engine/engine';
import { loadSession, saveSession } from '../lib/storage';
import { sfx } from '../lib/sound';
import { Board } from './Board';
import { Tray } from './Tray';
import { Controls, RotateControl } from './Controls';
import { Hud } from './Hud';
import { SelectedBox } from './SelectedBox';
import { PieceBody } from './Piece';
import { ConfirmSolution, WinModal } from './WinModal';

export interface WinInfo { levelId: string; stars: number; time: number; moves: number; hintsUsed: number; solutionViewed: boolean; placed: PlacedMap }

interface Props {
  level: Level; isLast: boolean; muted: boolean; streak?: number; autoStart?: boolean; noAssist?: boolean;
  onToggleMute: () => void; onExit: () => void; onNext: () => void;
  onWin: (info: WinInfo) => void;
  /** Remote hint provider (challenge mode). Defaults to the level's stored solution. */
  requestHint?: (placed: PlacedMap, locked: PieceId[]) => Promise<{ target: Placement; evict: PieceId[] }>;
  /** Remote solution reveal (challenge mode) — the solution is never shipped with the level. */
  requestReveal?: () => Promise<Placement[]>;
  renderWin?: (info: WinInfo, actions: { replay: () => void; exit: () => void }) => React.ReactNode;
}

const useTrayCell = () => {
  const [lg, setLg] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const m = window.matchMedia('(min-width: 1024px)');
    const fn = () => setLg(m.matches);
    m.addEventListener('change', fn);
    return () => m.removeEventListener('change', fn);
  }, []);
  return lg ? 13 : 8;
};

export default function GameScreen({ level, isLast, muted, streak, autoStart, noAssist, onToggleMute, onExit, onNext, onWin, requestHint, requestReveal, renderWin }: Props) {
  const [s, dispatch] = useReducer(reducer, level, (l) => initState(l, loadSession(l.id), autoStart));
  const [busy, setBusy] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useDrag(s, dispatch, boardRef);
  const [showWin, setShowWin] = useState(false);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const trayCell = useTrayCell();
  const solution = useMemo(() => solutionMap(s.level), [s.level]);

  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) dispatch({ type: 'TICK' }); }, 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (s.solved) { saveSession(level.id, null); return; }
    const { placed, locked, rotated, moves, hintsUsed, solutionViewed, elapsed, started } = s;
    saveSession(level.id, { levelId: level.id, placed, locked, rotated, moves, hintsUsed, solutionViewed, elapsed, started });
  }, [s, level.id]);

  useEffect(() => {
    if (!s.solved) return;
    sfx.win();
    onWin(winInfo());
    setShowWin(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.solved]);

  useEffect(() => {
    if (s.errorTick) boardRef.current?.parentElement?.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 240 });
  }, [s.errorTick]);

  useEffect(() => {
    if (s.selected || s.solved || s.showSolution || drag.floating) return;
    const next = s.level.pieces.find((id) => !s.placed[id] && !s.locked.includes(id));
    if (next) dispatch({ type: 'SELECT', id: next, quiet: true });
  }, [s.selected, s.solved, s.showSolution, s.placed, s.locked, s.level.pieces, drag.floating]);

  const rotate = () => { if (s.selected) { dispatch({ type: 'ROTATE' }); drag.clearGhost(); sfx.rotate(); } };
  const undo = () => { dispatch({ type: 'UNDO' }); sfx.undo(); };
  const winInfo = (): WinInfo => ({ levelId: level.id, stars: starsFor(s.hintsUsed, s.solutionViewed), time: s.elapsed, moves: s.moves,
    hintsUsed: s.hintsUsed, solutionViewed: s.solutionViewed, placed: s.placed });
  const remote = async <T,>(fn: () => Promise<T>, onOk: (v: T) => void) => {
    setBusy(true);
    try { onOk(await fn()); }
    catch (e) { dispatch({ type: 'INVALID', text: e instanceof Error ? e.message : 'Network problem — try again.' }); sfx.error(); }
    finally { setBusy(false); }
  };
  const hint = () => {
    if (!requestHint) { dispatch({ type: 'HINT' }); sfx.hint(); return; }
    if (busy) return;
    void remote(() => requestHint(s.placed, s.locked), (h) => { dispatch({ type: 'APPLY_HINT', target: h.target, evict: h.evict }); sfx.hint(); });
  };
  const showSolution = () => {
    if (requestReveal && !s.level.solution.length) void remote(requestReveal, (sol) => dispatch({ type: 'SET_SOLUTION', solution: sol }));
    else dispatch({ type: 'TOGGLE_SOLUTION' });
  };
  const reset = () => { dispatch({ type: 'RESET' }); sfx.undo(); };
  const replay = () => { dispatch({ type: 'REPLAY' }); setShowWin(false); sfx.undo(); };
  const toggleSolution = () => (s.showSolution || s.solutionViewed ? showSolution() : setConfirmSolution(true));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') rotate();
      else if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const filled = filledCellCount(s.placed);
  const open = openCellCount(level);
  const msgColor = s.message.kind === 'error' ? 'text-red-400' : s.message.kind === 'success' ? 'text-lime' : 'text-muted';

  return (
    <div data-testid="game-screen" className="relative z-10 mx-auto flex h-[100dvh] max-w-6xl flex-col justify-center overflow-hidden px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-[max(4px,env(safe-area-inset-top))] lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-10 lg:px-8">
      <section className="flex min-h-0 flex-col items-center lg:gap-4">
        <div className="w-full lg:max-w-[600px]"><Hud s={s} muted={muted} onToggleMute={onToggleMute} onBack={onExit} /></div>
        <div className="mt-1 w-full lg:mt-0 lg:max-w-[600px]">
          <Controls s={s} busy={busy} noAssist={noAssist} onUndo={undo} onHint={hint} onReset={reset} onSolution={toggleSolution} />
        </div>
        <p data-testid="game-message" className={`h-7 w-full truncate px-1 text-center text-xs font-medium leading-7 lg:text-sm ${msgColor}`}>{s.message.text}</p>
        <div className="board-size">
          <Board
            ref={boardRef}
            level={level}
            placed={s.showSolution ? solution : s.placed}
            locked={s.showSolution ? [] : s.locked}
            hiddenId={drag.draggingBoardId}
            ghost={s.showSolution ? null : drag.ghost}
            lastHint={s.lastHint}
            hintsUsed={s.hintsUsed}
            onCellTap={drag.onCellTap}
            onPiecePointerDown={drag.onBoardPieceDown}
            onHover={drag.onHover}
          />
        </div>
      </section>

      <aside className="mt-2 flex flex-col gap-2 lg:mt-0 lg:gap-4 lg:rounded-3xl lg:border lg:border-line lg:bg-surface/80 lg:p-6 lg:backdrop-blur-xl">
        <div className="hidden lg:block">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Your pieces</div>
          <h2 className="mt-1 font-display text-lg font-extrabold">Fit every coloured block</h2>
        </div>
        <div data-testid="piece-area" className="grid grid-cols-4 gap-1.5 lg:gap-2.5">
          <div className="col-span-2 row-span-2 flex flex-col gap-1.5 lg:gap-2.5">
            <SelectedBox s={s} cell={trayCell === 8 ? 24 : 30} onPointerDown={drag.onTrayDown} />
            <RotateControl s={s} onRotate={rotate} />
          </div>
          <Tray bare s={s} cell={trayCell} onPointerDown={drag.onTrayDown} />
        </div>
        <div className="hidden lg:block">
          <div className="h-2 overflow-hidden rounded-full bg-raised">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-lime transition-[width] duration-300" style={{ width: `${(filled / open) * 100}%` }} />
          </div>
          <div className="mt-2 flex justify-between font-mono text-[11px] text-muted">
            <span data-testid="pieces-placed-label">{Object.keys(s.placed).length} / {level.pieces.length} pieces</span>
            <span data-testid="squares-label">{filled} / {open} squares</span>
          </div>
          <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            <b className="text-slate-200">How to play:</b> drag pieces onto the board, or click a piece then a square (top-left corner). Press <kbd className="rounded bg-raised px-1 font-mono">R</kbd> to rotate. Click a placed piece to return it. Locked pieces are starter clues. Any complete fit wins.
          </p>
        </div>
      </aside>

      {drag.floating && createPortal(
        <div data-testid="drag-preview" className="pointer-events-none fixed z-40 scale-105 opacity-90 drop-shadow-[0_18px_24px_rgba(0,0,0,.6)]"
          style={{ left: drag.floating.left, top: drag.floating.top, width: drag.floating.w * drag.floating.cell, height: drag.floating.h * drag.floating.cell }}>
          <PieceBody id={drag.floating.id} w={drag.floating.w} h={drag.floating.h} />
        </div>, document.body)}

      {confirmSolution && (
        <ConfirmSolution
          onConfirm={() => { setConfirmSolution(false); showSolution(); }}
          onCancel={() => setConfirmSolution(false)}
        />
      )}
      {showWin && renderWin && renderWin(winInfo(), { replay, exit: onExit })}
      {showWin && !renderWin && (
        <WinModal
          label={level.label ?? `Level ${level.number}`} streak={streak} stars={starsFor(s.hintsUsed, s.solutionViewed)} time={s.elapsed} moves={s.moves}
          hintsUsed={s.hintsUsed} solutionViewed={s.solutionViewed} isLast={isLast}
          onNext={onNext} onReplay={replay} onLevels={onExit}
        />
      )}
    </div>
  );
}
