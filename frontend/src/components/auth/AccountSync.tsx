import { useEffect } from 'react';
import { useAuth } from '@clerk/react';
import { api, setAuthToken } from '../../lib/api';
import { refreshPlayer, setUsername } from '../../lib/player';
import { syncProgress } from '../../lib/sync';

/** Links this device's username/challenges to the account and syncs progress on sign-in. */
export const AccountSync = () => {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  useEffect(() => {
    if (!isLoaded) return;
    setAuthToken(isSignedIn ? () => getToken() : null);
    if (!isSignedIn) { void refreshPlayer(); return; }
    (async () => {
      try { setUsername((await api.link()).username); } catch { await refreshPlayer(); }
      await syncProgress();
    })();
  }, [isLoaded, isSignedIn, getToken]);
  return null;
};
