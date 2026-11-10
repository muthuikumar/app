import { ArrowRight, CheckCircle2, Download, Grid2x2, Inbox, Play, Share2, Swords, Trophy, Volume2, VolumeX } from 'lucide-react';
import { LEVELS } from '../engine/levels';
import type { Level } from '../engine/types';
import type { Progress } from '../lib/storage';
import type { DailyState } from '../lib/daily';
import { DailyCard } from './DailyCard';
import { GMark, LogoLockup } from './brand/Logo';
import { AccountChip, SyncNote } from './auth/AccountChip';

interface Props {
  progress: Progress; daily: DailyState; dailyLevel: Level; muted: boolean; canInstall: boolean; isIos: boolean;
  onPlayPuzzles: () => void; onPlayDaily: () => void; onSignIn: () => void; onCreate: () => void; onMine: () => void; onToggleMute: () => void; onInstall: () => void;
}

const FLOW = [
  { icon: Grid2x2, t: 'Create', d: 'Place 3 black blocks' },
  { icon: CheckCircle2, t: 'Check', d: 'Verify it’s solvable' },
  { icon: Share2, t: 'Challenge', d: 'Share with friends' },
  { icon: Trophy, t: 'Conquer', d: 'Solve, compare, rematch' },
];

const Secondary = ({ testid, onClick, icon: Icon, title, sub }: { testid: string; onClick: () => void; icon: typeof Play; title: string; sub: string }) => (
  <button type="button" data-testid={testid} onClick={onClick}
    className="group flex min-h-[76px] items-center gap-4 rounded-2xl border border-line bg-surface px-5 text-left transition-[background-color,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-lime/60 hover:bg-raised active:scale-[.98]">
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-raised text-lime"><Icon className="h-5 w-5" /></span>
    <span className="min-w-0 flex-1"><span className="block font-display text-base font-bold">{title}</span><span className="block text-xs text-muted">{sub}</span></span>
    <ArrowRight className="h-5 w-5 text-slate transition-transform duration-200 group-hover:translate-x-1 group-hover:text-lime" />
  </button>
);

export default function Home({ progress, daily, dailyLevel, muted, canInstall, isIos, onPlayPuzzles, onPlayDaily, onSignIn, onCreate, onMine, onToggleMute, onInstall }: Props) {
  const solved = LEVELS.filter((l) => progress.levels[l.id]?.completed).length;
  return (
    <div data-testid="home-screen" className="relative z-10 mx-auto min-h-[100dvh] max-w-5xl px-5 pb-14 pt-[max(16px,env(safe-area-inset-top))] lg:px-10 lg:pt-10">
      <header className="anim-fade-up flex items-center justify-between gap-3">
        <LogoLockup size={40} text="text-2xl" tagline />
        <div className="flex gap-2">
          <AccountChip onSignIn={onSignIn} />
          {canInstall && (
            <button type="button" data-testid="pwa-install-button" onClick={onInstall}
              className="flex h-11 items-center gap-1.5 rounded-xl border border-line bg-raised px-3 text-xs font-semibold transition-colors hover:bg-line">
              <Download className="h-4 w-4" /> Install
            </button>
          )}
          <button type="button" data-testid="sound-toggle-button" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'}
            className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-raised transition-colors hover:bg-line">
            {muted ? <VolumeX className="h-4 w-4 text-muted" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <section className="relative mt-10 grid gap-10 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
        <div className="anim-fade-up" style={{ animationDelay: '.06s' }}>
          <div className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-lime">Create. Challenge. Conquer.</div>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">Think you can<br />solve it?</h1>
          <p className="mt-4 max-w-md text-sm text-muted sm:text-base">Solve puzzles. Create challenges. Dare your friends.</p>

          <div className="mt-8 grid max-w-xl gap-3">
            <button type="button" data-testid="play-puzzles-button" onClick={onPlayPuzzles}
              className="group flex min-h-[84px] items-center gap-4 rounded-2xl bg-lime px-5 text-left text-ink shadow-[0_14px_40px_rgba(200,245,66,.28)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_50px_rgba(200,245,66,.38)] active:scale-[.98]">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink text-lime"><Play className="h-6 w-6 fill-lime" /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-extrabold">Play</span>
                <span className="block text-xs font-medium text-ink/70">{solved ? `${solved} of ${LEVELS.length} solved · continue where you left off` : `${LEVELS.length} levels · start with Level 1`}</span>
              </span>
              <ArrowRight className="h-6 w-6 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              <Secondary testid="create-challenge-button" onClick={onCreate} icon={Swords} title="Create Challenge" sub="Set the blocks, dare a friend" />
              <Secondary testid="my-challenges-button" onClick={onMine} icon={Inbox} title="My Challenges" sub="Created & received" />
            </div>
          </div>
          {isIos && <p className="mt-4 text-xs text-muted">Tip: tap Share → “Add to Home Screen” in Safari to install GridDare.</p>}
        </div>
        <div className="relative hidden lg:block" aria-hidden>
          <div className="absolute inset-0 -z-10 rounded-[40px] bg-lime/10 blur-3xl" />
          <div className="rounded-[32px] border border-line bg-surface/70 p-10 backdrop-blur-xl"><GMark size={260} animated /></div>
        </div>
      </section>

      <section data-testid="flow-strip" className="anim-fade-up mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4" style={{ animationDelay: '.15s' }}>
        {FLOW.map(({ icon: Icon, t, d }, i) => (
          <div key={t} className="rounded-2xl border border-line bg-surface/60 p-4">
            <div className="flex items-center justify-between"><Icon className="h-5 w-5 text-lime" /><span className="font-mono text-[10px] text-slate">0{i + 1}</span></div>
            <div className="mt-3 font-display text-sm font-bold">{t}</div>
            <div className="text-xs text-muted">{d}</div>
          </div>
        ))}
      </section>

      <DailyCard daily={daily} level={dailyLevel} onPlay={onPlayDaily} />
      <SyncNote onSignIn={onSignIn} />
    </div>
  );
}
