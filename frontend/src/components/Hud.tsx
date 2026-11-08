import { ChevronLeft, Footprints, Timer, Volume2, VolumeX } from 'lucide-react';
import type { GameState } from '../game/state';
import { formatTime } from '../lib/storage';

interface Props { s: GameState; muted: boolean; onToggleMute: () => void; onBack: () => void }

const Chip = ({ testid, icon, value }: { testid: string; icon: React.ReactNode; value: string | number }) => (
  <div className="flex items-center gap-1 rounded-lg border border-line bg-raised px-2 py-1.5 font-mono text-xs font-bold text-slate-100">
    {icon}
    <span data-testid={testid}>{value}</span>
  </div>
);

export const Hud = ({ s, muted, onToggleMute, onBack }: Props) => (
  <header className="flex items-center gap-2 py-2 lg:py-0">
    <button type="button" data-testid="levels-back-button" onClick={onBack} aria-label="Back to levels"
      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
      <ChevronLeft className="h-5 w-5" />
    </button>
    <div className="min-w-0 flex-1">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-lime">{s.level.label ?? `Level ${String(s.level.number).padStart(2, '0')}`}</span>
        <span data-testid="level-difficulty" className="hidden rounded-full border border-line px-1.5 text-[9px] font-semibold uppercase tracking-wider text-muted sm:inline">{s.level.difficulty}</span>
      </div>
      <h1 data-testid="level-title" className="truncate font-display text-base font-extrabold tracking-tight lg:text-2xl">{s.level.name}</h1>
    </div>
    <Chip testid="timer-display" icon={<Timer className="h-3.5 w-3.5 text-muted" />} value={formatTime(s.elapsed)} />
    <Chip testid="move-counter" icon={<Footprints className="h-3.5 w-3.5 text-muted" />} value={s.moves} />
    <button type="button" data-testid="sound-toggle-button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
      {muted ? <VolumeX className="h-4 w-4 text-muted" /> : <Volume2 className="h-4 w-4" />}
    </button>
  </header>
);
