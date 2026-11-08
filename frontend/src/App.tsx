import { useEffect, useState } from 'react';
import { LEVELS } from './engine/levels';
import { validateLevel } from './engine/engine';
import { isUnlocked, loadProgress, recordWin, saveProgress, type Progress } from './lib/storage';
import { isMuted, setMuted } from './lib/sound';
import GameScreen from './components/GameScreen';
import Home from './components/Home';
import { currentStreak, dailyLevel, loadDaily, recordDaily, todayKey, type DailyState } from './lib/daily';

interface InstallEvent extends Event { prompt: () => Promise<void> }

if (import.meta.env.DEV) LEVELS.flatMap(validateLevel).forEach((e) => console.error('[BlockFit level data]', e));

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [playing, setPlaying] = useState<number | 'daily' | null>(null);
  const [daily, setDaily] = useState<DailyState>(loadDaily);
  const [dailyKey, setDailyKey] = useState(todayKey);
  const [muted, setMutedState] = useState(isMuted);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const update = (p: Progress) => { setProgress(p); saveProgress(p); };
  const play = (i: number) => {
    if (!isUnlocked(progress, i)) return;
    setPlaying(i);
    update({ ...progress, lastLevel: i });
  };
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };

  if (playing === null) {
    return (
      <Home progress={progress} daily={daily} dailyLevel={dailyLevel(todayKey())} muted={muted}
        onPlayDaily={() => { setDailyKey(todayKey()); setPlaying('daily'); }} canInstall={!!installEvt} isIos={isIos} onPlay={play} onToggleMute={toggleMute}
        onInstall={() => { installEvt?.prompt(); setInstallEvt(null); }} />
    );
  }

  if (playing === 'daily') {
    const level = dailyLevel(dailyKey);
    return (
      <GameScreen
        key={level.id}
        level={level}
        isLast={false}
        streak={currentStreak(daily, dailyKey)}
        muted={muted}
        onToggleMute={toggleMute}
        onExit={() => setPlaying(null)}
        onNext={() => setPlaying(null)}
        onWin={(_id, stars, time, moves) => setDaily(recordDaily(loadDaily(), dailyKey, { stars, time, moves }))}
      />
    );
  }

  const level = LEVELS[playing];
  return (
    <GameScreen
      key={level.id}
      level={level}
      isLast={playing === LEVELS.length - 1}
      muted={muted}
      onToggleMute={toggleMute}
      onExit={() => setPlaying(null)}
      onNext={() => { const n = Math.min(playing + 1, LEVELS.length - 1); setPlaying(n); update({ ...loadProgress(), lastLevel: n }); }}
      onWin={(id, stars, time, moves) => update(recordWin(loadProgress(), id, stars, time, moves))}
    />
  );
}
