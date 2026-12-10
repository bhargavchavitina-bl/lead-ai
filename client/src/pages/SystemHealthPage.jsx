import { Layers, ShieldCheck } from 'lucide-react';
import { ConnectionStatusCard } from '../components/ConnectionStatusCard.jsx';
import { Card, CardContent } from '../components/ui/Card.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useHealthCheck } from '../hooks/useHealthCheck.js';

export function SystemHealthPage({ embedded = false }) {
  const { status, data, error, lastCheckedAt, checkHealth } = useHealthCheck();

  return (
    <div className="space-y-6">
      {!embedded && (
        <PageHeader
          title="Backend System Health"
          description="Live verification of the Express API server and Vite proxy connectivity established in Phase 1."
        />
      )}

      <ConnectionStatusCard
        status={status}
        data={data}
        error={error}
        lastCheckedAt={lastCheckedAt}
        onRetry={checkHealth}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Layers className="h-4 w-4 text-cyan-400" />
              Phase 1 Foundation Preserved
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              The live Express API health endpoint (<code>GET /api/health</code>) remains active via{' '}
              <code>apiClient</code> and <code>useHealthCheck</code> without mocked fallbacks.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Phase 5 AI Lead Discovery, Research &amp; Database Active
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Supabase PostgreSQL via Prisma ORM, HttpOnly JWT cookie auth, Gemini AI lead discovery &amp; qualification, company research, and ICP scoring are active. Gmail OAuth &amp; autonomous sending arrive in later phases.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
