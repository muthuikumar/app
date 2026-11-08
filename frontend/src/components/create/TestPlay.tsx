import { Pencil, Send, Trophy } from 'lucide-react';
import type { BlackMap } from '../../engine/black';
import { blackRect, layoutKey, toList } from '../../engine/black';
import type { Level } from '../../engine/types';
import { PIECE_IDS } from '../../engine/pieces';
import { Modal } from '../Modal';
import { ActionButton, fmtClock } from '../ui';

/** A local, unsaved level built from the creator's verified layout. No hints or solution — the creator plays it blind. */
export const testLevel = (placements: BlackMap): Level => ({
  id: `test-${layoutKey(placements)}`, number: 0, pack: 'Test', label: 'Testing your puzzle', name: 'Test my puzzle',
  difficulty: 'Expert', rows: 8, cols: 8, obstacles: toList(placements).map(blackRect), pieces: PIECE_IDS, solution: [], clues: [],
});

export const TestWinModal = ({ seconds, moves, onBack, onPublish }: { seconds: number; moves: number; onBack: () => void; onPublish: () => void }) => (
  <Modal testid="test-win-modal">
    <Trophy className="mx-auto h-10 w-10 text-amber-400" />
    <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight">You solved your puzzle!</h2>
    <p className="mt-2 text-sm text-muted">
      Time <b data-testid="test-win-time" className="font-mono text-slate-100">{fmtClock(seconds * 1000)}</b> · <b className="font-mono text-slate-100">{moves}</b> moves.
      You can show this time to friends as a target.
    </p>
    <div className="mt-4 grid gap-2">
      <ActionButton testid="test-win-publish-button" variant="primary" onClick={onPublish}><Send className="h-4 w-4" /> Continue to publish</ActionButton>
      <ActionButton testid="test-win-back-button" onClick={onBack}><Pencil className="h-4 w-4" /> Back to editor</ActionButton>
    </div>
  </Modal>
);
