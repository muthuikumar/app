import { ArrowRight, Flame, LayoutGrid, RotateCcw } from 'lucide-react';
import { Modal, ModalButton } from './Modal';
import { Stars } from './Stars';
import { formatTime } from '../lib/storage';

interface Props {
  label: string; streak?: number; stars: number; time: number; moves: number; hintsUsed: number; solutionViewed: boolean; isLast: boolean;
  onNext: () => void; onReplay: () => void; onLevels: () => void;
}

const Stat = ({ label, value, testid }: { label: string; value: string | number; testid: string }) => (
  <div className="rounded-xl border border-line bg-raised px-2 py-2.5">
    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</div>
    <div data-testid={testid} className="font-mono text-lg font-bold">{value}</div>
  </div>
);

export const WinModal = ({ label, streak, stars, time, moves, hintsUsed, solutionViewed, isLast, onNext, onReplay, onLevels }: Props) => (
  <Modal testid="win-modal">
    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-lime">{label} cleared</div>
    <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight">{streak !== undefined ? 'Daily solved!' : isLast ? 'Every level complete!' : 'Perfect fit!'}</h2>
    <div className="my-5 flex justify-center"><Stars count={stars} size={44} animate testid="win-stars" /></div>
    <div className="grid grid-cols-3 gap-2">
      <Stat label="Time" value={formatTime(time)} testid="win-time" />
      <Stat label="Moves" value={moves} testid="win-moves" />
      <Stat label="Hints" value={hintsUsed} testid="win-hints" />
    </div>
    {streak !== undefined && (
      <div data-testid="win-streak" className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-orange-500/40 bg-orange-500/10 py-2.5 font-bold text-orange-300">
        <Flame className="h-5 w-5 fill-orange-400 text-orange-400" /> {streak}-day streak
      </div>
    )}
    <p className="mt-3 text-xs text-muted">
      {solutionViewed ? 'Solution was revealed — 1 star max.' : stars === 3 ? 'No hints used. Flawless.' : 'Replay without hints to earn 3 stars.'}
    </p>
    <div className="mt-3">
      {!isLast && streak === undefined && <ModalButton testid="win-modal-next-level" primary onClick={onNext}>Next level <ArrowRight className="h-4 w-4" /></ModalButton>}
      <ModalButton testid="win-modal-replay" onClick={onReplay}><RotateCcw className="h-4 w-4" /> Replay</ModalButton>
      <ModalButton testid="win-modal-levels" primary={isLast || streak !== undefined} onClick={onLevels}><LayoutGrid className="h-4 w-4" /> {streak !== undefined ? 'Back home' : 'All levels'}</ModalButton>
    </div>
  </Modal>
);

export const ConfirmSolution = ({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) => (
  <Modal testid="solution-confirm-modal">
    <h2 className="font-display text-2xl font-extrabold tracking-tight">Reveal the solution?</h2>
    <p className="mt-2 text-sm text-muted">Peeking caps this level at 1 star. Your board stays as it is.</p>
    <div className="mt-4">
      <ModalButton testid="solution-confirm-button" primary onClick={onConfirm}>Show solution</ModalButton>
      <ModalButton testid="solution-cancel-button" onClick={onCancel}>Keep trying</ModalButton>
    </div>
  </Modal>
);
