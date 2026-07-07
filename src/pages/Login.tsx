import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';

export function Login() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setInfo(null);
    setBusy(true);
    const err = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (err) {
      setError(err);
      return;
    }
    if (mode === 'signup') {
      setInfo(
        'Account created. If email confirmation is enabled on your Supabase project, check your inbox before signing in.'
      );
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-ink-950 px-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 space-y-4">
        <div>
          <div className="font-display text-lg text-ink-900">Fieldline</div>
          <p className="text-sm text-mist-500">
            {mode === 'signin' ? 'Sign in to your account' : 'Create an account'}
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-sm text-mist-500">Email</label>
            <input
              type="email"
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              placeholder="you@company.com"
            />
          </div>
          <div>
            <label className="text-sm text-mist-500">Password</label>
            <input
              type="password"
              className="mt-1 w-full rounded-md border border-mist-200 px-3 py-2 text-sm"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
              placeholder="••••••••"
            />
          </div>
        </div>

        {error && <p className="text-sm text-danger-500">{error}</p>}
        {info && <p className="text-sm text-ok-500">{info}</p>}

        <button
          onClick={submit}
          disabled={busy || !email || !password}
          className="w-full rounded-md bg-signal-500 px-4 py-2 text-sm font-medium text-white hover:bg-signal-600 disabled:opacity-50"
        >
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Sign up'}
        </button>

        <button
          onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
          className="w-full text-center text-sm text-mist-500 hover:text-ink-900"
        >
          {mode === 'signin' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
}
