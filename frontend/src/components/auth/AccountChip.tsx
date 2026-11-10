import { Show, UserButton } from '@clerk/react';
import { LogIn } from 'lucide-react';
import { usePlayer } from '../../lib/player';

export const AccountChip = ({ onSignIn }: { onSignIn: () => void }) => {
  const { username } = usePlayer();
  return (
    <div className="flex items-center gap-2">
      {username && <span data-testid="home-username" className="max-w-[88px] truncate rounded-xl border border-line bg-raised px-2.5 py-2.5 font-mono text-xs text-lime sm:max-w-[140px] sm:px-3">@{username}</span>}
      <Show when="signed-out">
        <button type="button" data-testid="home-sign-in-button" onClick={onSignIn}
          aria-label="Sign in"
          className="flex h-11 items-center gap-1.5 rounded-xl border border-line bg-raised px-3 text-xs font-semibold transition-colors hover:border-lime/60 hover:bg-line">
          <LogIn className="h-4 w-4" /> <span className={username ? 'hidden sm:inline' : ''}>Sign in</span>
        </button>
      </Show>
      <Show when="signed-in">
        <div data-testid="home-user-button" className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-raised"><UserButton /></div>
      </Show>
    </div>
  );
};

export const SyncNote = ({ onSignIn }: { onSignIn: () => void }) => {
  const { username } = usePlayer();
  return (
    <div data-testid="sync-note" className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface/60 px-4 py-3 text-xs text-muted">
      <span>{username ? <>Playing as <b className="font-mono text-lime">@{username}</b>. </> : null}
        <Show when="signed-out">Optional: sign in with email to keep stars, streak and challenges on every device.</Show>
        <Show when="signed-in">Signed in — your progress syncs across devices.</Show>
      </span>
      <Show when="signed-out">
        <button type="button" data-testid="sync-note-sign-in-button" onClick={onSignIn} className="font-semibold text-lime hover:underline">Sign in or create account</button>
      </Show>
    </div>
  );
};
