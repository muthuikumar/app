import { useEffect, useState } from 'react';
import { ClerkProvider } from '@clerk/react';
import { dark } from '@clerk/ui/themes';
import { go } from '../../lib/router';
import { GMark } from '../brand/Logo';

const appearance = {
  theme: dark,
  captcha: { theme: 'dark' as const },
  variables: {
    colorPrimary: '#C8F542', colorPrimaryForeground: '#0B1220', colorBackground: '#111A2E', colorForeground: '#F8FAFC',
    colorInput: '#18233A', colorInputForeground: '#F8FAFC', colorBorder: '#475569', borderRadius: '14px',
  },
};

const BACKEND_URL = import.meta.env.REACT_APP_BACKEND_URL;

interface Config { enabled: boolean; publishable_key: string; proxy_url: string }

// Starts Clerk from the backend's runtime config, so deploy's live keys need no rebuild.
export default function ClerkAuthProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = await (await fetch(`${BACKEND_URL}/api/clerk/config`)).json();
        if (cfg.enabled) { if (!cancelled) setConfig(cfg); return; }
      } catch { /* backend restarting */ }
      if (cancelled) return;
      if (attempt >= 20) { setUnavailable(true); return; }
      setTimeout(() => load(attempt + 1), 1500);
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (unavailable) return <p style={{ padding: 24 }}>GridDare can't reach the server right now. Refresh the page to try again.</p>;
  if (!config) return <div role="status" aria-label="Loading" className="grid min-h-[100dvh] place-items-center"><GMark size={64} animated /></div>;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={appearance}
      routerPush={(to: string) => go(to)}
      routerReplace={(to: string) => go(to, true)}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  );
}
