import { AlertTriangle, CheckCircle2, CircleHelp, RefreshCw, XCircle } from 'lucide-react';
import type { CheckResult } from '../../lib/api';
import { DifficultyMeter } from '../ui';

type CheckState = { phase: 'idle' } | { phase: 'checking'; key: string } | { phase: 'done'; result: CheckResult } | { phase: 'error'; message: string; key: string };

const countText = (r: CheckResult) =>
  r.countKind === 'exact' ? `Exactly ${r.solutionCount} solution${r.solutionCount === 1 ? '' : 's'}`
    : r.countKind === 'lower_bound' ? `At least ${r.solutionCount} solutions (${r.solutionCount}+)` : 'Solution count unknown';

const Box = ({ tone, icon, title, children, testid }: { tone: string; icon: React.ReactNode; title: string; children?: React.ReactNode; testid: string }) => (
  <div data-testid={testid} role="status" className={`anim-fade-up rounded-2xl border p-4 ${tone}`}>
    <div className="flex items-center gap-2 font-display text-lg font-extrabold">{icon}{title}</div>
    <div className="mt-1 text-sm text-slate-300">{children}</div>
  </div>
);

export const CheckPanel = ({ check, current, result, onRetry }: { check: CheckState; current: string; result: CheckResult | null; onRetry: () => void }) => {
  if (check.phase === 'idle' || check.phase === 'checking') return null;
  if (check.phase === 'error') {
    if (check.key !== current) return null;
    return (
      <Box testid="check-result-error" tone="border-amber-500/40 bg-amber-500/10" icon={<AlertTriangle className="h-5 w-5 text-amber-400" />} title="Couldn't check">
        {check.message}
        <button type="button" data-testid="check-retry-button" onClick={onRetry} className="mt-2 flex items-center gap-1 text-xs font-bold text-amber-300"><RefreshCw className="h-3.5 w-3.5" /> Try again</button>
      </Box>
    );
  }
  if (!result) return <p data-testid="check-stale" className="text-center text-xs text-amber-300">Layout changed — check again before publishing.</p>;
  if (result.status === 'SOLVABLE') return (
    <Box testid="check-result-solvable" tone="border-lime/50 bg-lime/10" icon={<CheckCircle2 className="h-5 w-5 text-lime" />} title="Solvable">
      Verified: all eight coloured blocks fit the 58 open squares.
      <div className="mt-2 flex flex-wrap gap-2 font-mono text-xs">
        <span data-testid="check-solution-count" className="rounded-lg border border-line bg-raised px-2 py-1">{countText(result)}</span>
      </div>
      <div className="mt-3"><DifficultyMeter testid="check-difficulty" label={result.difficulty?.label} basis={result.difficulty?.basis} /></div>
      <p className="mt-2 text-[11px] text-muted">Difficulty is estimated from how many solutions exist — fewer solutions usually means harder. It is not a guarantee.</p>
    </Box>
  );
  if (result.status === 'UNSOLVABLE') return (
    <Box testid="check-result-unsolvable" tone="border-red-500/40 bg-red-500/10" icon={<XCircle className="h-5 w-5 text-red-400" />} title="No solution">
      The solver searched every possible arrangement — the eight coloured blocks cannot fill this board. Move a black block and check again.
    </Box>
  );
  if (result.status === 'UNKNOWN_TIMEOUT') return (
    <Box testid="check-result-timeout" tone="border-amber-500/40 bg-amber-500/10" icon={<CircleHelp className="h-5 w-5 text-amber-400" />} title="Unknown — timed out">
      The solver ran out of time before finishing. This does not mean it's impossible.
      <button type="button" data-testid="check-retry-button" onClick={onRetry} className="mt-2 flex items-center gap-1 text-xs font-bold text-amber-300"><RefreshCw className="h-3.5 w-3.5" /> Try again</button>
    </Box>
  );
  return (
    <Box testid="check-result-invalid" tone="border-red-500/40 bg-red-500/10" icon={<XCircle className="h-5 w-5 text-red-400" />} title="Validation error">{result.error}</Box>
  );
};
