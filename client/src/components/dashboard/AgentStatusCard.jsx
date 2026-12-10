import { Cpu, Pause, Play, Square, StepForward } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card.jsx';
import { StatusIndicator } from '../ui/StatusIndicator.jsx';

const STATUS_TONE = {
  Running: 'success',
  Paused: 'warning',
  Stopped: 'danger',
  Idle: 'neutral',
};

export function AgentStatusCard({
  agentState,
  agentMonitor = null,
  runningCycle = false,
  onStart,
  onPause,
  onResume,
  onStop,
  onRunCycle,
}) {
  const { status, currentTask, leadsProcessed, emailsSent, lastActivity } = agentState;
  const tone = STATUS_TONE[status] || 'neutral';
  const todayUsage = agentMonitor?.usageSummary?.today;
  const todayLimits = agentMonitor?.usageSummary?.limits;
  const pendingApproval = agentMonitor?.pendingApprovalTasksCount ?? 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-500/30 bg-blue-500/15 text-blue-300">
            <Cpu className="h-4 w-4" />
          </span>
          <div>
            <CardTitle>Autonomous Agent Status</CardTitle>
            <p className="text-[11px] text-slate-400">
              Bounded Orchestrator · {agentState.autonomyLevel || 'APPROVAL_REQUIRED'}
            </p>
          </div>
        </div>
        <Badge tone={tone}>
          <StatusIndicator label={status} tone={tone} pulse={status === 'Running'} />
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-3">
          <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Current Task
          </p>
          <p className="mt-1 text-xs text-slate-200">{currentTask}</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-slate-800/70 bg-[#0b1120] p-3">
            <p className="text-[11px] text-slate-400">
              {todayUsage ? 'AI Calls Today' : 'Processed'}
            </p>
            <p className="mt-0.5 text-base font-semibold text-slate-100">
              {todayUsage
                ? `${todayUsage.aiCallsUsed}/${todayLimits?.dailyAiCallLimit || 40}`
                : leadsProcessed}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/70 bg-[#0b1120] p-3">
            <p className="text-[11px] text-slate-400">
              {todayUsage ? 'Awaiting Review' : 'Emails Sent'}
            </p>
            <p className="mt-0.5 text-base font-semibold text-slate-100">
              {todayUsage ? pendingApproval : emailsSent}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/70 bg-[#0b1120] p-3">
            <p className="text-[11px] text-slate-400">Last Activity</p>
            <p className="mt-1 truncate text-xs font-medium text-slate-200">{lastActivity || '—'}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {status === 'Idle' || status === 'Stopped' ? (
              <Button variant="primary" size="xs" onClick={onStart}>
                <Play className="h-3.5 w-3.5" />
                Start
              </Button>
            ) : status === 'Paused' ? (
              <Button variant="primary" size="xs" onClick={onResume}>
                <Play className="h-3.5 w-3.5" />
                Resume
              </Button>
            ) : (
              <Button variant="secondary" size="xs" onClick={onPause}>
                <Pause className="h-3.5 w-3.5" />
                Pause
              </Button>
            )}

            <Button
              variant="danger"
              size="xs"
              disabled={status === 'Stopped'}
              onClick={onStop}
            >
              <Square className="h-3 w-3" />
              Stop
            </Button>

            {onRunCycle && (
              <Button
                variant="cyan"
                size="xs"
                disabled={runningCycle || status === 'Stopped'}
                onClick={onRunCycle}
              >
                <StepForward className="h-3.5 w-3.5" />
                {runningCycle ? 'Running...' : 'Run Cycle'}
              </Button>
            )}
          </div>

          <Link
            to="/agent"
            className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
          >
            Open Control Center &rarr;
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
