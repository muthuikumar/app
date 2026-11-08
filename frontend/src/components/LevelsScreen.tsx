import { ChevronLeft, Lock, Play, Volume2, VolumeX } from 'lucide-react';
import { EXPERT_PACK, LEVELS } from '../engine/levels';
import type { Level } from '../engine/types';
import { formatTime, isUnlocked, type Progress } from '../lib/storage';
import { Stars } from './Stars';

interface Props {
  progress: Progress; muted: boolean;
  onPlay: (index: number) => void; onBack: () => void; onToggleMute: () => void;
}

const PACKS = [
  { key: 'original', name: LEVELS[0].pack, note: 'Fixed black blocks · fewer clues each level' },
  { key: 'expert', name: EXPERT_PACK, note: 'Black blocks move every level · no clues' },
];

const ObstacleMap = ({ level }: { level: Level }) => (
  <div className="relative h-7 w-7 rounded-[4px] border border-line bg-raised" aria-hidden>
    {level.obstacles.map((o, i) => (
      <div key={i} className="absolute rounded-[1px] bg-slate-400/70"
        style={{ left: `${(o.c / level.cols) * 100}%`, top: `${(o.r / level.rows) * 100}%`, width: `${(o.w / level.cols) * 100}%`, height: `${(o.h / level.rows) * 100}%` }} />
    ))}
  </div>
);

export default function LevelsScreen({ progress, muted, onPlay, onBack, onToggleMute }: Props) {
  const solved = LEVELS.filter((l) => progress.levels[l.id]?.completed).length;
  const stars = LEVELS.reduce((n, l) => n + (progress.levels[l.id]?.stars ?? 0), 0);
  const nextIndex = LEVELS.findIndex((l, i) => isUnlocked(progress, i) && !progress.levels[l.id]?.completed);
  const continueIndex = nextIndex === -1 ? progress.lastLevel : nextIndex;

  return (
    <div data-testid="levels-screen" className="relative z-10 mx-auto min-h-[100dvh] max-w-5xl px-4 pb-12 pt-[max(12px,env(safe-area-inset-top))] lg:px-10 lg:pt-10">
      <header className="flex items-center gap-3 py-2">
        <button type="button" data-testid="page-back-button" onClick={onBack} aria-label="Back to home"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-lime">Play puzzles</div>
          <h1 className="truncate font-display text-xl font-extrabold tracking-tight lg:text-3xl">Choose a level</h1>
        </div>
        <button type="button" data-testid="sound-toggle-button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}
          className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
          {muted ? <VolumeX className="h-4 w-4 text-muted" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </header>

      <section className="anim-fade-up mt-6 flex flex-wrap items-center gap-3">
        <button type="button" data-testid="continue-button" onClick={() => onPlay(continueIndex)}
          className="flex min-h-[56px] items-center gap-2 rounded-2xl bg-lime px-6 py-4 font-display font-bold text-ink shadow-[0_10px_30px_rgba(200,245,66,.25)] transition-[transform,background-color] duration-150 hover:bg-lime/90 active:scale-[.97]">
          <Play className="h-5 w-5 fill-ink" /> {solved ? `Continue · Level ${continueIndex + 1}` : 'Start Level 1'}
        </button>
        <div className="flex gap-2 font-mono text-xs">
          <span data-testid="levels-solved-count" className="rounded-xl border border-line bg-surface px-3 py-2.5">{solved} / {LEVELS.length} solved</span>
          <span data-testid="stars-total" className="rounded-xl border border-line bg-surface px-3 py-2.5 text-amber-300">★ {stars} / {LEVELS.length * 3}</span>
        </div>
      </section>

      {PACKS.map((pack) => (
      <section key={pack.name} className="mt-12" data-testid={`pack-${pack.key}`}>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-muted">{pack.name}</h2>
          <span className="text-xs text-muted">{pack.note}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {LEVELS.map((l, i) => {
            if (l.pack !== pack.name) return null;
            const unlocked = isUnlocked(progress, i);
            const rec = progress.levels[l.id];
            return (
              <button
                key={l.id}
                type="button"
                data-testid={`level-card-${l.number}`}
                data-unlocked={unlocked}
                disabled={!unlocked}
                onClick={() => onPlay(i)}
                className={`anim-fade-up group relative flex min-h-[132px] flex-col justify-between rounded-2xl border p-4 text-left transition-[transform,border-color,background-color] duration-200
                  ${unlocked ? 'border-line bg-surface hover:-translate-y-0.5 hover:border-lime/60' : 'cursor-not-allowed border-line/50 bg-surface/40'}
                  ${rec?.completed ? 'border-lime/30' : ''}`}
                style={{ animationDelay: `${0.12 + Math.min(i % 10, 10) * 0.035}s` }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className={`font-display text-3xl font-extrabold ${unlocked ? '' : 'text-line'}`}>{String(l.number).padStart(2, '0')}</span>
                    <ObstacleMap level={l} />
                  </div>
                  {!unlocked ? <Lock className="h-4 w-4 text-muted" data-testid={`level-lock-${l.number}`} /> : rec?.completed ? <Stars count={rec.stars} size={13} testid={`level-stars-${l.number}`} /> : null}
                </div>
                <div>
                  <div className={`text-sm font-bold ${unlocked ? 'text-slate-100' : 'text-muted'}`}>{l.name}</div>
                  <div className="mt-0.5 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted">
                    <span>{l.difficulty}</span>
                    {rec?.completed && <span className="font-mono normal-case">{formatTime(rec.bestTime)}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
      ))}

      <section className="mt-10 grid gap-3 text-xs text-muted sm:grid-cols-3">
        {[
          ['Drag or tap', 'Drag a block onto the board, or tap it and tap a square.'],
          ['Rotate', 'Turn the selected block 90° with Rotate (or the R key).'],
          ['3 hints per level', 'Each hint locks one correct block. No hints = 3 stars.'],
        ].map(([t, d]) => (
          <div key={t} className="rounded-2xl border border-line bg-surface/60 p-4">
            <div className="mb-1 text-sm font-bold text-slate-100">{t}</div>{d}
          </div>
        ))}
      </section>
    </div>
  );
}
