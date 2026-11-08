import { Download, Inbox, Lock, Play, Swords, Volume2, VolumeX } from 'lucide-react';
import { EXPERT_PACK, LEVELS } from '../engine/levels';
import type { Level } from '../engine/types';
import { formatTime, isUnlocked, type Progress } from '../lib/storage';
import { Stars } from './Stars';
import { DailyCard } from './DailyCard';
import type { DailyState } from '../lib/daily';

interface Props {
  progress: Progress; daily: DailyState; dailyLevel: Level; muted: boolean; canInstall: boolean; isIos: boolean;
  onPlay: (index: number) => void; onPlayDaily: () => void; onCreate: () => void; onMine: () => void; onToggleMute: () => void; onInstall: () => void;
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

const Logo = () => (
  <div className="grid h-11 w-11 grid-cols-3 grid-rows-3 gap-[2px] rounded-xl border border-line bg-surface p-1.5">
    <div className="piece piece-A col-span-2 row-span-2 !rounded-[3px]" />
    <div className="piece piece-E row-span-2 !rounded-[3px]" />
    <div className="piece piece-C col-span-2 !rounded-[3px]" />
    <div className="obstacle !rounded-[3px]" />
  </div>
);

export default function Home({ progress, daily, dailyLevel, onPlayDaily, onCreate, onMine, muted, canInstall, isIos, onPlay, onToggleMute, onInstall }: Props) {
  const solved = LEVELS.filter((l) => progress.levels[l.id]?.completed).length;
  const stars = LEVELS.reduce((n, l) => n + (progress.levels[l.id]?.stars ?? 0), 0);
  const nextIndex = LEVELS.findIndex((l, i) => isUnlocked(progress, i) && !progress.levels[l.id]?.completed);
  const continueIndex = nextIndex === -1 ? progress.lastLevel : nextIndex;

  return (
    <div data-testid="home-screen" className="relative z-10 mx-auto min-h-[100dvh] max-w-5xl px-5 pb-12 pt-[max(20px,env(safe-area-inset-top))] lg:px-10 lg:pt-12">
      <header className="anim-fade-up flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <div className="font-display text-2xl font-black tracking-tight">Block<span className="text-lime">Fit</span></div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-muted">Puzzle Lab</div>
          </div>
        </div>
        <div className="flex gap-2">
          {canInstall && (
            <button type="button" data-testid="pwa-install-button" onClick={onInstall}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-line bg-raised px-3 text-xs font-bold transition-colors hover:bg-line">
              <Download className="h-4 w-4" /> Install
            </button>
          )}
          <button type="button" data-testid="sound-toggle-button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}
            className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
            {muted ? <VolumeX className="h-4 w-4 text-muted" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <section className="anim-fade-up mt-10 lg:mt-16" style={{ animationDelay: '.08s' }}>
        <div className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-lime">Phase 1 · {LEVELS.length} levels</div>
        <h1 className="mt-3 max-w-2xl font-display text-4xl font-black leading-[1.02] tracking-tight sm:text-5xl lg:text-6xl">
          Eight blocks.<br />Three obstacles.<br /><span className="text-muted">Zero gaps.</span>
        </h1>
        <p className="mt-4 max-w-md text-sm text-muted sm:text-base">Drag, rotate and fit every coloured block into the 8×8 board around the black pieces — first on the original board, then with black blocks that move every level.</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" data-testid="continue-button" onClick={() => onPlay(continueIndex)}
            className="flex items-center gap-2 rounded-2xl bg-lime px-6 py-4 font-bold text-ink shadow-[0_10px_30px_rgba(163,230,53,.25)] transition-[transform,background-color] duration-150 hover:bg-lime/90 active:scale-[.97]">
            <Play className="h-5 w-5 fill-ink" /> {solved ? `Continue · Level ${continueIndex + 1}` : 'Start Level 1'}
          </button>
          <div className="flex gap-2 font-mono text-xs">
            <span data-testid="levels-solved-count" className="rounded-xl border border-line bg-surface px-3 py-2.5">{solved} / {LEVELS.length} solved</span>
            <span data-testid="stars-total" className="rounded-xl border border-line bg-surface px-3 py-2.5 text-amber-300">★ {stars} / {LEVELS.length * 3}</span>
          </div>
        </div>
        {isIos && <p className="mt-4 text-xs text-muted">Tip: tap Share → “Add to Home Screen” in Safari to install BlockFit.</p>}
        <div className="mt-6 grid max-w-md grid-cols-2 gap-3">
          <button type="button" data-testid="create-challenge-button" onClick={onCreate}
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-orange-400/50 bg-orange-400/10 px-4 text-left transition-[background-color,transform] duration-150 hover:bg-orange-400/20 active:scale-[.98]">
            <Swords className="h-6 w-6 shrink-0 text-orange-300" />
            <span><span className="block text-sm font-bold">Create Challenge</span><span className="block text-[11px] text-muted">Design & send to a friend</span></span>
          </button>
          <button type="button" data-testid="my-challenges-button" onClick={onMine}
            className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-line bg-surface px-4 text-left transition-[background-color,transform] duration-150 hover:bg-raised active:scale-[.98]">
            <Inbox className="h-6 w-6 shrink-0 text-muted" />
            <span><span className="block text-sm font-bold">My Challenges</span><span className="block text-[11px] text-muted">Plays & completions</span></span>
          </button>
        </div>
      </section>

      <DailyCard daily={daily} level={dailyLevel} onPlay={onPlayDaily} />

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
                    <span className={`font-display text-3xl font-black ${unlocked ? '' : 'text-line'}`}>{String(l.number).padStart(2, '0')}</span>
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
