import { useState } from 'react';
import { Bot, Lock, Mail } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Input.jsx';
import { StatusIndicator } from '../components/ui/StatusIndicator.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useHealthCheck } from '../hooks/useHealthCheck.js';

export function LoginPage() {
  const { isAuthenticated, loading, login } = useAuth();
  const health = useHealthCheck();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || '/'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await login({ email: email.trim(), password });
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#080d1a] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-slate-800/90 bg-[#0f1629] p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
            <Bot className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-semibold text-slate-100">Autonomous Lead Agent</h1>
            <p className="text-xs text-slate-400">Sign in to your workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-300"
            >
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" size="lg" disabled={submitting} className="w-full">
            <Lock className="h-4 w-4" />
            {submitting ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
          <span>New to the platform?</span>
          <Link to="/register" className="font-medium text-cyan-400 hover:text-cyan-300">
            Create an account &rarr;
          </Link>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3 text-[11px] text-slate-400">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-medium text-slate-300">
              <Mail className="h-3.5 w-3.5 text-cyan-400" />
              Protected by HttpOnly JWT Cookies
            </p>
            <div className="flex items-center gap-2" title={health.error || undefined}>
              <StatusIndicator
                label={health.status === 'connected' ? 'API Connected' : health.status === 'checking' ? 'Checking...' : 'API Offline'}
                tone={health.status === 'connected' ? 'success' : health.status === 'checking' ? 'warning' : 'danger'}
              />
              {health.status === 'error' && (
                <button
                  type="button"
                  onClick={health.checkHealth}
                  className="text-[11px] font-medium text-cyan-400 underline-offset-2 hover:text-cyan-300 hover:underline"
                >
                  Retry
                </button>
              )}
            </div>
          </div>
          <p className="mt-1">
            Workspace data is persisted in Supabase PostgreSQL via Express and Prisma.
          </p>
        </div>
      </div>
    </div>
  );
}
