import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Ban,
  CheckCircle2,
  Compass,
  Cpu,
  Gauge,
  Globe,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Square,
  Target,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DiscoveryPage } from './DiscoveryPage.jsx';
import { ResearchPage } from './ResearchPage.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { Input, Textarea } from '../components/ui/Input.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { StatusIndicator } from '../components/ui/StatusIndicator.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

const STATUS_TONE = {
  Running: 'success',
  Paused: 'warning',
  Stopped: 'danger',
  Idle: 'neutral',
};

const TASK_TONE = {
  COMPLETED: 'success',
  AWAITING_APPROVAL: 'cyan',
  RETRY_SCHEDULED: 'warning',
  FAILED: 'danger',
  RUNNING: 'info',
  PENDING: 'neutral',
  SKIPPED: 'neutral',
  CANCELLED: 'danger',
};

const AUTONOMY_MODES = [
  'Autonomous (Manual Trigger)',
  'Require Human Approval',
  'Classify & Draft Only',
  'Disabled',
];

const AGENT_AUTONOMY_LEVELS = [
  { value: 'APPROVAL_REQUIRED', label: 'Bounded (Human Approval on Send)' },
  { value: 'AUTONOMOUS', label: 'Autonomous Pipeline (Approval-Gated Send)' },
  { value: 'DRAFT_ONLY', label: 'Draft Only (No Automated Dispatch)' },
  { value: 'MANUAL_ONLY', label: 'Manual Trigger Only' },
  { value: 'DISABLED', label: 'Disabled' },
];

function BudgetBar({ label, used, limit }) {
  const safeLimit = Math.max(1, Number(limit) || 1);
  const pct = Math.min(100, Math.round(((Number(used) || 0) / safeLimit) * 100));
  const barColor =
    pct >= 90 ? 'from-rose-500 to-amber-400' : pct >= 70 ? 'from-amber-400 to-cyan-400' : 'from-blue-500 to-cyan-400';

  return (
    <div className="space-y-1.5 rounded-lg border border-slate-800/80 bg-[#0b1120] p-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-slate-100">
          {Number(used || 0).toLocaleString()} / {Number(limit || 0).toLocaleString()}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function AgentPage({ initialTab = null }) {
  const {
    agentState,
    agentMonitor,
    discoveryJobs,
    companies,
    gmailStatus,
    setAgentLifecycle,
    resetAgentErrors,
    triggerAgentRun,
    cancelAgentRun,
    retryAgentTask,
    updateAgentConfig,
    notify,
  } = useAppState();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    initialTab || (['orchestrator', 'discovery', 'research'].includes(urlTab) ? urlTab : 'orchestrator')
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (urlTab && ['orchestrator', 'discovery', 'research'].includes(urlTab)) {
      setActiveTab(urlTab);
    }
  }, [initialTab, urlTab]);

  const selectAgentTab = (tabKey) => {
    setActiveTab(tabKey);
    if (tabKey === 'orchestrator') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: tabKey });
    }
  };

  const [goalForm, setGoalForm] = useState(agentState.goalConfig);
  const [autonomyForm, setAutonomyForm] = useState(agentState.autonomyConfig);
  const [limitsForm, setLimitsForm] = useState(agentState.limitsConfig);
  const [goalError, setGoalError] = useState('');
  const [runningAction, setRunningAction] = useState('');
  const [retryingTaskId, setRetryingTaskId] = useState(null);
  const [taskFilter, setTaskFilter] = useState('ALL');
  const [includeDiscovery, setIncludeDiscovery] = useState(false);

  useEffect(() => {
    setGoalForm(agentState.goalConfig);
    setAutonomyForm(agentState.autonomyConfig);
    setLimitsForm(agentState.limitsConfig);
  }, [agentState.goalConfig, agentState.autonomyConfig, agentState.limitsConfig]);

  const tone = STATUS_TONE[agentState.status] || 'neutral';
  const latestRun = agentMonitor?.latestRun || null;
  const recentRuns = agentMonitor?.recentRuns || [];
  const recentTasks = useMemo(() => agentMonitor?.recentTasks || [], [agentMonitor]);
  const usageToday = agentMonitor?.usageSummary?.today || {};
  const usageLimits = agentMonitor?.usageSummary?.limits || {};

  const filteredTasks = useMemo(() => {
    if (taskFilter === 'ALL') return recentTasks;
    return recentTasks.filter((t) => t.status === taskFilter);
  }, [recentTasks, taskFilter]);

  const handleSaveGoal = (e) => {
    e.preventDefault();
    if (!goalForm.agentName.trim() || !goalForm.campaignGoal.trim()) {
      setGoalError('Agent name and campaign goal are required.');
      return;
    }
    setGoalError('');
    updateAgentConfig('goalConfig', goalForm);
  };

  const handleSaveAutonomy = (e) => {
    e.preventDefault();
    updateAgentConfig('autonomyConfig', autonomyForm);
  };

  const handleSaveLimits = (e) => {
    e.preventDefault();
    updateAgentConfig('limitsConfig', {
      ...limitsForm,
      dailyLeadLimit: Number(limitsForm.dailyLeadLimit) || 30,
      dailyEmailLimit: Number(limitsForm.dailyEmailLimit) || 25,
      dailyAiCallLimit: Number(limitsForm.dailyAiCallLimit) || 40,
      dailyActionLimit: Number(limitsForm.dailyActionLimit) || 60,
      dailyTokenBudget: Number(limitsForm.dailyTokenBudget) || 150000,
      maxFollowUps: Number(limitsForm.maxFollowUps) || 3,
      minLeadScore: Number(limitsForm.minLeadScore) || 75,
      maxRetryAttempts: Number(limitsForm.maxRetryAttempts) || 3,
      pauseOnErrorStreak: Number(limitsForm.pauseOnErrorStreak) || 5,
    });
  };

  const handleTriggerRun = async ({ dryRun = false } = {}) => {
    setRunningAction(dryRun ? 'dry' : 'live');
    try {
      await triggerAgentRun({ maxTasks: 10, includeDiscovery, dryRun });
    } catch (err) {
      notify('Autonomous Run Blocked', err.message, 'warning');
    } finally {
      setRunningAction('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agent Workspace"
        description="Run autonomous discovery & company research pipelines, qualify leads against your ICP, and manage bounded execution limits."
        demoLabel="AI Agent + Discovery + Research"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={Boolean(runningAction) || agentState.status === 'Stopped'}
              onClick={() => handleTriggerRun({ dryRun: true })}
            >
              {runningAction === 'dry' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
              )}
              Dry Run
            </Button>
            <Button
              variant="primary"
              disabled={Boolean(runningAction) || agentState.status === 'Stopped'}
              onClick={() => handleTriggerRun({ dryRun: false })}
            >
              {runningAction === 'live' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run Autonomous Cycle
            </Button>
            {agentState.status === 'Idle' || agentState.status === 'Stopped' ? (
              <Button variant="secondary" onClick={() => setAgentLifecycle('Running')}>
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                Enable Scheduler
              </Button>
            ) : agentState.status === 'Paused' ? (
              <Button variant="secondary" onClick={() => setAgentLifecycle('Running')}>
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                Resume Scheduler
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAgentLifecycle('Paused')}>
                <Pause className="h-3.5 w-3.5 text-amber-400" />
                Pause Scheduler
              </Button>
            )}
            <Button
              variant="danger"
              disabled={agentState.status === 'Stopped'}
              onClick={() => setAgentLifecycle('Stopped')}
            >
              <Square className="h-3.5 w-3.5" />
              Kill Switch (Stop)
            </Button>
          </div>
        }
      />

      {/* Consolidated AI Agent Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/90 bg-[#0f1629] p-2">
        {[
          { key: 'orchestrator', label: 'Autonomous Orchestrator', icon: Cpu },
          {
            key: 'discovery',
            label: `Lead Discovery (${discoveryJobs?.length || 0})`,
            icon: Compass,
          },
          {
            key: 'research',
            label: `Company Research (${companies?.length || 0})`,
            icon: Globe,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => selectAgentTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'border border-cyan-500/35 bg-blue-600/20 text-cyan-300'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'discovery' && <DiscoveryPage embedded />}
      {activeTab === 'research' && <ResearchPage embedded />}

      {activeTab === 'orchestrator' && (
        <>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 text-cyan-400" />
          <span>
            Human Approval Boundary Enforced:{' '}
            {gmailStatus.connected
              ? `Connected (${gmailStatus.email}); only explicitly approved outreach & follow-ups can dispatch.`
              : 'Gmail OAuth is not configured/connected — drafts queue in Outreach & Follow-ups Approval Queues with zero unintended sends.'}
          </span>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-cyan-100">
          <input
            type="checkbox"
            checked={includeDiscovery}
            onChange={(e) => setIncludeDiscovery(e.target.checked)}
            className="h-3.5 w-3.5 accent-cyan-400"
          />
          Include new prospect discovery in cycle
        </label>
      </div>

      {agentState.consecutiveErrors > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          <span>
            Circuit Breaker Telemetry: {agentState.consecutiveErrors} consecutive error(s) recorded (auto-pauses at{' '}
            {limitsForm.pauseOnErrorStreak || 5}).
          </span>
          <Button variant="outline" size="xs" onClick={resetAgentErrors}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Error Streak
          </Button>
        </div>
      )}

      {/* Agent Run Monitor & Daily Usage */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <div>
                <CardTitle>Autonomous Orchestration Monitor</CardTitle>
                <CardDescription>Real-time run lifecycle, decision gate &amp; task telemetry</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={tone}>
                <StatusIndicator label={agentState.status} tone={tone} pulse={agentState.status === 'Running'} />
              </Badge>
              {latestRun?.status === 'RUNNING' && (
                <Button variant="danger" size="xs" onClick={() => cancelAgentRun(latestRun.id)}>
                  <Ban className="h-3.5 w-3.5" />
                  Cancel Run
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                <p className="text-[11px] tracking-wider text-slate-400 uppercase">Current Objective</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {latestRun?.goalSummary || agentState.currentGoal}
                </p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                <p className="text-[11px] tracking-wider text-slate-400 uppercase">Orchestrator Stage</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {latestRun?.stageMessage || agentState.currentTask}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Latest Run:{' '}
                  <strong className="text-slate-200">
                    {latestRun ? `${latestRun.triggerType} · ${latestRun.status}` : 'No runs executed yet'}
                  </strong>
                </span>
                <span className="font-semibold text-cyan-300">
                  {latestRun ? `${latestRun.progressPct}%` : `${agentState.progressPercent}%`}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
                  style={{ width: `${latestRun ? latestRun.progressPct : agentState.progressPercent}%` }}
                />
              </div>
              {latestRun && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-400">
                  <span>Tasks: {latestRun.totalTasks}</span>
                  <span className="text-emerald-300">Completed: {latestRun.completedTasks}</span>
                  <span className="text-cyan-300">Awaiting Approval: {latestRun.awaitingApprovalTasks}</span>
                  <span>Skipped: {latestRun.skippedTasks}</span>
                  {latestRun.failedTasks > 0 && (
                    <span className="text-rose-300">Failed/Retry: {latestRun.failedTasks}</span>
                  )}
                  <span>AI Calls: {latestRun.aiCallsUsed}</span>
                </div>
              )}
            </div>

            {recentRuns.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                  Recent Orchestration Runs
                </p>
                <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#0b1120]">
                  {recentRuns.slice(0, 4).map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs">
                      <div>
                        <span className="font-medium text-slate-200">{r.goalSummary}</span>
                        <p className="text-[11px] text-slate-400">
                          {r.triggerType} {r.dryRun ? '(Dry Run)' : ''} ·{' '}
                          {r.startedAt ? new Date(r.startedAt).toLocaleString() : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400">
                          {r.completedTasks}/{r.totalTasks} done
                        </span>
                        <Badge tone={TASK_TONE[r.status] || 'neutral'}>{r.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-blue-400" />
              <div>
                <CardTitle>Daily Budgets &amp; Quotas</CardTitle>
                <CardDescription>Real-time safety ceilings ({agentMonitor?.usageSummary?.usageDate || 'Today'})</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <BudgetBar
              label="Leads Discovered"
              used={usageToday.leadsDiscovered}
              limit={usageLimits.dailyLeadLimit ?? limitsForm.dailyLeadLimit}
            />
            <BudgetBar
              label="Emails Sent"
              used={usageToday.emailsSent}
              limit={usageLimits.dailyEmailLimit ?? limitsForm.dailyEmailLimit}
            />
            <BudgetBar
              label="Gemini AI Calls"
              used={usageToday.aiCallsUsed}
              limit={usageLimits.dailyAiCallLimit ?? limitsForm.dailyAiCallLimit}
            />
            <BudgetBar
              label="Agent Actions"
              used={usageToday.actionsExecuted}
              limit={usageLimits.dailyActionLimit ?? limitsForm.dailyActionLimit}
            />
            <BudgetBar
              label="Estimated Tokens"
              used={usageToday.estimatedTokens}
              limit={usageLimits.dailyTokenBudget ?? limitsForm.dailyTokenBudget}
            />
            <div className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#0b1120] px-3 py-2 text-[11px]">
              <span className="text-slate-400">Pending Human Approvals</span>
              <Link to="/outreach" className="font-semibold text-cyan-300 hover:text-cyan-200">
                {agentMonitor?.pendingApprovalTasksCount ?? 0} task(s) →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Task Execution Log */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <div>
              <CardTitle>Agent Task Execution &amp; Recovery Log</CardTitle>
              <CardDescription>
                Idempotent step records, policy decisions, human-approval pauses, and retry status
              </CardDescription>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {['ALL', 'AWAITING_APPROVAL', 'COMPLETED', 'RETRY_SCHEDULED', 'FAILED', 'SKIPPED'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTaskFilter(st)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  taskFilter === st
                    ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                    : 'border border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTasks.length === 0 ? (
            <div className="flex items-center gap-2 px-6 py-8 text-xs text-slate-400">
              <CheckCircle2 className="h-4 w-4 text-slate-500" />
              No agent tasks recorded in this filter yet. Click &ldquo;Run Autonomous Cycle&rdquo; or &ldquo;Dry Run&rdquo; to execute bounded tasks.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-y border-slate-800 bg-[#0b1120] text-[11px] text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Task Type</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Decision / Details</th>
                    <th className="px-3 py-2.5">Attempts</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredTasks.map((task) => {
                    const retryable = ['FAILED', 'RETRY_SCHEDULED', 'SKIPPED'].includes(task.status);
                    return (
                      <tr key={task.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-slate-200">{task.taskType}</p>
                          <p className="text-[11px] text-slate-500">
                            {task.campaign?.name || task.targetEntityType || 'Workspace'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge tone={TASK_TONE[task.status] || 'neutral'}>{task.status}</Badge>
                        </td>
                        <td className="max-w-md px-3 py-2.5">
                          <p className="text-slate-300">{task.decisionReason || 'Executed'}</p>
                          {task.errorMessage && (
                            <p className="mt-0.5 text-[11px] text-rose-300">{task.errorMessage}</p>
                          )}
                          {task.nextRetryAt && task.status === 'RETRY_SCHEDULED' && (
                            <p className="mt-0.5 text-[11px] text-amber-300">
                              Next retry: {new Date(task.nextRetryAt).toLocaleString()}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                          {task.attemptCount}/{task.maxAttempts}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {task.status === 'AWAITING_APPROVAL' ? (
                            <Link
                              to={task.taskType === 'SCHEDULE_FOLLOWUP' ? '/follow-ups' : '/outreach'}
                              className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                            >
                              Review Queue →
                            </Link>
                          ) : retryable ? (
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={retryingTaskId === task.id}
                              onClick={async () => {
                                setRetryingTaskId(task.id);
                                try {
                                  await retryAgentTask(task.id);
                                } catch (err) {
                                  notify('Retry Failed', err.message, 'warning');
                                } finally {
                                  setRetryingTaskId(null);
                                }
                              }}
                            >
                              <RotateCcw className="h-3 w-3" />
                              Retry
                            </Button>
                          ) : (
                            <span className="text-[11px] text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Goal Configuration */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <div>
              <CardTitle>Goal Configuration</CardTitle>
              <CardDescription>Define the target customer profile and autonomous campaign objective</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveGoal} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label="Agent Name"
                value={goalForm.agentName}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, agentName: e.target.value }))}
              />
              <Input
                label="Target Industry"
                value={goalForm.targetIndustry}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, targetIndustry: e.target.value }))}
              />
              <Input
                label="Target Country"
                value={goalForm.targetCountry}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, targetCountry: e.target.value }))}
              />
              <Input
                label="Company Size"
                value={goalForm.companySize}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, companySize: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Campaign Goal"
                value={goalForm.campaignGoal}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, campaignGoal: e.target.value }))}
              />
              <Input
                label="Target Number of Leads"
                type="number"
                min={1}
                max={500}
                value={goalForm.targetLeadCount}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, targetLeadCount: Number(e.target.value) }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Textarea
                label="Target Customer Profile (ICP)"
                rows={3}
                value={goalForm.targetCustomerProfile}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, targetCustomerProfile: e.target.value }))}
              />
              <Textarea
                label="Business Services Offered"
                rows={3}
                value={goalForm.businessServicesOffered}
                onChange={(e) => setGoalForm((prev) => ({ ...prev, businessServicesOffered: e.target.value }))}
              />
            </div>

            {goalError && <p className="text-xs text-rose-400">{goalError}</p>}

            <div className="flex justify-end">
              <Button type="submit" variant="primary">
                <Save className="h-3.5 w-3.5" />
                Save Goal Config
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Autonomy & Limits */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-blue-400" />
              <div>
                <CardTitle>Autonomy &amp; Permission Boundaries</CardTitle>
                <CardDescription>Stage policies and mandatory human approval controls</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAutonomy} className="space-y-4">
              <Select
                label="Overall Autonomy Mode"
                value={autonomyForm.autonomyLevel || 'APPROVAL_REQUIRED'}
                onChange={(e) => setAutonomyForm((p) => ({ ...p, autonomyLevel: e.target.value }))}
                options={AGENT_AUTONOMY_LEVELS}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Select
                  label="Research Autonomy"
                  value={autonomyForm.researchAutonomy}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, researchAutonomy: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
                <Select
                  label="Lead Qualification Autonomy"
                  value={autonomyForm.qualificationAutonomy}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, qualificationAutonomy: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
                <Select
                  label="Email Generation Autonomy"
                  value={autonomyForm.emailGenerationAutonomy}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, emailGenerationAutonomy: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
                <Select
                  label="Email Sending Approval"
                  value={autonomyForm.emailSendingApproval}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, emailSendingApproval: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
                <Select
                  label="Follow-up Autonomy"
                  value={autonomyForm.followUpAutonomy}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, followUpAutonomy: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
                <Select
                  label="Reply Handling Autonomy"
                  value={autonomyForm.replyHandlingAutonomy}
                  onChange={(e) => setAutonomyForm((p) => ({ ...p, replyHandlingAutonomy: e.target.value }))}
                  options={AUTONOMY_MODES}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3 text-xs sm:grid-cols-2">
                {[
                  ['autoResearchEnabled', 'Auto-research pending companies'],
                  ['autoQualifyEnabled', 'Auto-qualify new leads against ICP'],
                  ['autoCampaignAssign', 'Auto-attach high-fit leads to campaign'],
                  ['autoGenerateOutreach', 'Auto-draft personalized outreach'],
                  ['requireHumanApprovalForSend', 'Require human approval before send'],
                ].map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(autonomyForm[key])}
                      onChange={(e) => setAutonomyForm((p) => ({ ...p, [key]: e.target.checked }))}
                      className="h-3.5 w-3.5 accent-cyan-400"
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="secondary">
                  <Save className="h-3.5 w-3.5" />
                  Save Autonomy Policy
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <div>
                <CardTitle>Budgets, Retries &amp; Execution Limits</CardTitle>
                <CardDescription>Daily safety ceilings, token caps, circuit breaker &amp; schedule window</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveLimits} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Daily Lead Limit"
                  type="number"
                  min={1}
                  max={500}
                  value={limitsForm.dailyLeadLimit}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, dailyLeadLimit: e.target.value }))}
                />
                <Input
                  label="Daily Email Limit"
                  type="number"
                  min={1}
                  max={500}
                  value={limitsForm.dailyEmailLimit}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, dailyEmailLimit: e.target.value }))}
                />
                <Input
                  label="Daily AI Call Limit"
                  type="number"
                  min={1}
                  max={1000}
                  value={limitsForm.dailyAiCallLimit ?? 40}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, dailyAiCallLimit: e.target.value }))}
                />
                <Input
                  label="Daily Action Limit"
                  type="number"
                  min={1}
                  max={2000}
                  value={limitsForm.dailyActionLimit ?? 60}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, dailyActionLimit: e.target.value }))}
                />
                <Input
                  label="Daily Token Budget"
                  type="number"
                  min={1000}
                  max={5000000}
                  value={limitsForm.dailyTokenBudget ?? 150000}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, dailyTokenBudget: e.target.value }))}
                />
                <Input
                  label="Minimum Lead Score"
                  type="number"
                  min={0}
                  max={100}
                  value={limitsForm.minLeadScore}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, minLeadScore: e.target.value }))}
                />
                <Input
                  label="Maximum Follow-ups"
                  type="number"
                  min={0}
                  max={10}
                  value={limitsForm.maxFollowUps}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, maxFollowUps: e.target.value }))}
                />
                <Input
                  label="Max Task Retries"
                  type="number"
                  min={1}
                  max={10}
                  value={limitsForm.maxRetryAttempts ?? 3}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, maxRetryAttempts: e.target.value }))}
                />
                <Input
                  label="Circuit Breaker Error Streak"
                  type="number"
                  min={1}
                  max={50}
                  value={limitsForm.pauseOnErrorStreak ?? 5}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, pauseOnErrorStreak: e.target.value }))}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Hours Start"
                    type="time"
                    value={limitsForm.workingHoursStart}
                    onChange={(e) => setLimitsForm((p) => ({ ...p, workingHoursStart: e.target.value }))}
                  />
                  <Input
                    label="Hours End"
                    type="time"
                    value={limitsForm.workingHoursEnd}
                    onChange={(e) => setLimitsForm((p) => ({ ...p, workingHoursEnd: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="secondary">
                  <Save className="h-3.5 w-3.5" />
                  Save Safety Limits
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  );
}
