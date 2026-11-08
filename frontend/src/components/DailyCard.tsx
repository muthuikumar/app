import { useEffect, useState } from 'react';
import { CalendarDays, Check, Flame, Play } from 'lucide-react';
import type { Level } from '../engine/types';
import { currentStreak, msUntilTomorrow, todayKey, type DailyState } from '../lib/daily';
import { Stars } from './Stars';

const countdown = (ms: number) => {
  const t = Math.floor(ms / 1000);
  return `${Math.floor(t / 3600)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`;
};

const lastWeek = () => Array.from({ length: 7 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - (6 - i));
  return { key: todayKey(d), day: d.toLocaleDateString('en-US', { weekday: 'narrow' }) };
});

const ObstaclePreview = ({ level }: { level: Level }) => (
  <div className="board-surface relative aspect-square w-24 shrink-0 rounded-lg border border-line sm:w-28" aria-hidden>
    {level.obstacles.map((o, i) => (
      <div key={i} className="obstacle absolute !rounded-[2px]"
        style={{ left: `${(o.c / level.cols) * 100}%`, top: `${(o.r / level.rows) * 100}%`, width: `${(o.w / level.cols) * 100}%`, height: `${(o.h / level.rows) * 100}%` }} />
    ))}
  </div>
);

export const DailyCard = ({ daily, level, onPlay }: { daily: DailyState; level: Level; onPlay: () => void }) => {
  const [left, setLeft] = useState(msUntilTomorrow);
  useEffect(() => {
    const t = setInterval(() => setLeft(msUntilTomorrow()), 30000);
    return () => clearInterval(t);
  }, []);
  const today = todayKey();
  const rec = daily.days[today];
  const streak = currentStreak(daily, today);

  return (
    <section data-testid="daily-card" className="anim-fade-up relative mt-10 overflow-hidden rounded-3xl border border-orange-500/30 bg-gradient-to-br from-orange-500/10 via-surface to-surface p-5 sm:p-6" style={{ animationDelay: '.1s' }}>
      <div className="flex items-start gap-4 sm:gap-6">
        <ObstaclePreview level={level} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-orange-300">
            <CalendarDays className="h-3.5 w-3.5" /> {level.label}
          </div>
          <h2 data-testid="daily-title" className="mt-1 truncate font-display text-xl font-extrabold tracking-tight sm:text-2xl">Daily Puzzle</h2>
          <p className="truncate text-xs text-muted">New expert layout every day</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span data-testid="daily-streak" className="flex items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2 py-1 font-bold text-orange-300">
              <Flame className={`h-3.5 w-3.5 ${streak ? 'fill-orange-400 text-orange-400' : 'text-muted'}`} /> {streak} day{streak === 1 ? '' : 's'}
            </span>
            <span data-testid="daily-best-streak" className="rounded-lg border border-line px-2 py-1 text-muted">Best {daily.best}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex gap-1 sm:gap-1.5" data-testid="daily-week">
          {lastWeek().map(({ key, day }) => (
            <div key={key} className="flex flex-col items-center gap-1">
              <div className={`grid h-5 w-5 place-items-center rounded-md border sm:h-6 sm:w-6 ${daily.days[key] ? 'border-orange-400 bg-orange-400 text-ink' : key === today ? 'border-orange-400/60' : 'border-line'}`}>
                {daily.days[key] && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </div>
              <span className="text-[9px] font-semibold text-muted">{day}</span>
            </div>
          ))}
        </div>
        {rec ? (
          <div className="flex flex-col items-end gap-1" data-testid="daily-solved">
            <Stars count={rec.stars} size={18} />
            <button type="button" data-testid="daily-play-button" onClick={onPlay}
              className="whitespace-nowrap rounded-xl border border-orange-400/50 bg-orange-400/10 px-3 py-2 text-xs font-bold text-orange-300 transition-colors hover:bg-orange-400/20">
              Replay · next in {countdown(left)}
            </button>
          </div>
        ) : (
          <button type="button" data-testid="daily-play-button" onClick={onPlay}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-orange-400 px-4 py-3 text-sm font-bold text-ink shadow-[0_10px_30px_rgba(251,146,60,.25)] transition-[transform,background-color] duration-150 hover:bg-orange-300 active:scale-[.97]">
            <Play className="h-4 w-4 fill-ink" /> Play today
          </button>
        )}
      </div>
    </section>
  );
};
