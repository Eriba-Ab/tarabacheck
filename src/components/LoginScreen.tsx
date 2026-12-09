import { useState, type FormEvent } from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface LoginScreenProps {
  misconfigured: boolean;
  onSuccess: (username: string) => void;
}

export function LoginScreen({ misconfigured, onSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('desk');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) {
      setError('Enter your desk access password.');
      return;
    }
    setIsSubmitting(true);
    setError('');
    try {
      const data = await apiFetch<{ authenticated: boolean; username: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim() || 'desk', password }),
      });
      if (data.authenticated) {
        onSuccess(data.username);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-sm border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2 text-emerald-700">
          <Lock className="h-4 w-4" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wide">
            Internal Access
          </span>
        </div>
        <h1 className="mt-2 font-display text-lg font-bold text-slate-900">
          Taraba Progress Desk
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Gov. Dr. Agbu Kefas Media &amp; Civic Scorecard Workspace
        </p>

        {misconfigured ? (
          <div className="mt-4 border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
            Server authentication is not configured for production. Set{' '}
            <code className="font-mono font-semibold">DESK_ACCESS_PASSWORD</code> or{' '}
            <code className="font-mono font-semibold">DESK_USERS</code> in the server environment
            before signing in.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Desk Username</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Access Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isSubmitting ? 'Signing in...' : 'Sign In to Workspace'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
