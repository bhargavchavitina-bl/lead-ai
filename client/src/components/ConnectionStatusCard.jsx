import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  Server,
} from 'lucide-react';
import { getApiBaseDescription } from '../services/apiClient.js';
import { formatTimestamp, formatUptime } from '../utils/formatters.js';

export function ConnectionStatusCard({
  status,
  data,
  error,
  lastCheckedAt,
  onRetry,
}) {
  const isChecking = status === 'checking';
  const isConnected = status === 'connected';

  return (
    <section
      aria-label="Backend connection status"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800 text-sky-400">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Backend Health Check
            </h2>
            <p className="text-xs text-slate-400">
              Endpoint: <code className="text-slate-300">GET /api/health</code> via{' '}
              <span className="text-slate-300">{getApiBaseDescription()}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              isChecking
                ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                : isConnected
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
            }`}
          >
            {isChecking ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : isConnected ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
            {isChecking
              ? 'Checking...'
              : isConnected
                ? 'Connected'
                : 'Unreachable'}
          </span>

          <button
            type="button"
            onClick={onRetry}
            disabled={isChecking}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            Re-check
          </button>
        </div>
      </div>

      {isConnected && data && (
        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs text-slate-400">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Service
            </dt>
            <dd className="mt-1 truncate text-sm font-medium text-slate-100">
              {data.service}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
            <dt className="text-xs text-slate-400">Environment</dt>
            <dd className="mt-1 text-sm font-medium text-slate-100">
              {data.environment} (Phase {data.phase})
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
            <dt className="flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              Server Uptime
            </dt>
            <dd className="mt-1 text-sm font-medium text-slate-100">
              {formatUptime(data.uptimeSeconds)}
            </dd>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
            <dt className="text-xs text-slate-400">Server Timestamp</dt>
            <dd className="mt-1 text-sm font-medium text-slate-100">
              {formatTimestamp(data.timestamp)}
            </dd>
          </div>
        </dl>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-rose-500/30 bg-rose-950/30 p-4 text-sm text-rose-200"
        >
          <p className="font-medium text-rose-300">
            Backend connection failed
          </p>
          <p className="mt-1 text-xs text-rose-200/80">
            {error || 'Unable to reach /api/health. Ensure the Express server is running.'}
          </p>
        </div>
      )}

      {lastCheckedAt && (
        <p className="mt-4 text-right text-xs text-slate-500">
          Last verified at {formatTimestamp(lastCheckedAt)}
        </p>
      )}
    </section>
  );
}
