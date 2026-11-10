import { useEffect, useState } from 'react';
import { LEVELS } from './engine/levels';
import { validateLevel } from './engine/engine';
import { isUnlocked, loadProgress, recordWin, saveProgress, type Progress } from './lib/storage';
import { isMuted, setMuted } from './lib/sound';
import GameScreen from './components/GameScreen';
import Home from './components/Home';
import LevelsScreen from './components/LevelsScreen';
import { currentStreak, dailyLevel, loadDaily, recordDaily, todayKey, type DailyState } from './lib/daily';
import { useRoute } from './lib/router';
import CreateScreen from './components/create/CreateScreen';
import ChallengeScreen from './components/challenge/ChallengeScreen';
import MyChallenges from './components/challenge/MyChallenges';
import AuthPage from './components/auth/AuthPage';
import { SYNC_EVENT, syncProgress } from './lib/sync';

interface InstallEvent extends Event { prompt: () => Promise<void> }

if (import.meta.env.DEV) LEVELS.flatMap(validateLevel).forEach((e) => console.error('[GridDare level data]', e));

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.matchMedia('(display-mode: standalone)').matches;

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [playing, setPlaying] = useState<number | 'daily' | null>(null);
  const [daily, setDaily] = useState<DailyState>(loadDaily);
  const [dailyKey, setDailyKey] = useState(todayKey);
  const [muted, setMutedState] = useState(isMuted);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const { pathname, params, navigate } = useRoute();

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallEvt(e as InstallEvent); };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  useEffect(() => {
    const onSync = () => { setProgress(loadProgress()); setDaily(loadDaily()); };
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, []);

  const update = (p: Progress) => { setProgress(p); saveProgress(p); };
  const play = (i: number) => {
    if (!isUnlocked(progress, i)) return;
    setPlaying(i);
    update({ ...progress, lastLevel: i });
  };
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };

  if (pathname.startsWith('/sign-in')) return <AuthPage key="in" mode="in" navigate={navigate} />;
  if (pathname.startsWith('/sign-up')) return <AuthPage key="up" mode="up" navigate={navigate} />;
  const challengeMatch = pathname.match(/^\/challenge\/([A-Za-z0-9_-]+)\/?$/);
  if (challengeMatch) return <ChallengeScreen key={challengeMatch[1]} shareId={challengeMatch[1]} navigate={navigate} muted={muted} onToggleMute={toggleMute} />;
  if (pathname.startsWith('/create')) return <CreateScreen key={params.get('remix') ?? 'new'} remixId={params.get('remix')} navigate={navigate} muted={muted} onToggleMute={toggleMute} />;
  if (pathname.startsWith('/mine')) return <MyChallenges navigate={navigate} />;

  if (playing === null) {
    if (pathname.startsWith('/play')) return <LevelsScreen progress={progress} muted={muted} onPlay={play} onBack={() => navigate('/')} onToggleMute={toggleMute} />;
    return (
      <Home progress={progress} daily={daily} dailyLevel={dailyLevel(todayKey())} muted={muted}
        onSignIn={() => navigate('/sign-in')} onCreate={() => navigate('/create')} onMine={() => navigate('/mine')} onPlayPuzzles={() => navigate('/play')}
        onPlayDaily={() => { setDailyKey(todayKey()); setPlaying('daily'); }} canInstall={!!installEvt} isIos={isIos} onToggleMute={toggleMute}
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
        onWin={({ stars, time, moves }) => { setDaily(recordDaily(loadDaily(), dailyKey, { stars, time, moves })); void syncProgress(); }}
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
      onWin={({ levelId, stars, time, moves }) => { update(recordWin(loadProgress(), levelId, stars, time, moves)); void syncProgress(); }}
    />
  );
}
