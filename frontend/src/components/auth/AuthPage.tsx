import { SignIn, SignUp } from '@clerk/react';
import { Cloud } from 'lucide-react';
import type { Navigate } from '../../lib/router';
import { PageShell } from '../ui';

export default function AuthPage({ mode, navigate }: { mode: 'in' | 'up'; navigate: Navigate }) {
  return (
    <PageShell testid="auth-screen" kicker="Optional" title={mode === 'in' ? 'Sign in' : 'Create account'} onBack={() => navigate('/')}>
      <p data-testid="auth-optional-note" className="mx-auto mt-2 flex max-w-md items-start gap-2 rounded-2xl border border-line bg-surface/60 p-3 text-xs text-muted">
        <Cloud className="h-4 w-4 shrink-0 text-lime" />
        Signing in is optional. It keeps your stars, daily streak and published challenges on every device.
      </p>
      <div className="mt-6 flex justify-center pb-10">
        {mode === 'in'
          ? <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
          : <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />}
      </div>
    </PageShell>
  );
}
