import { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Cpu,
  Pause,
  Play,
  Save,
  Shield,
  Sliders,
  Square,
  Target,
} from 'lucide-react';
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

const AUTONOMY_MODES = [
  'Autonomous (Manual Trigger)',
  'Autonomous (Simulated)',
  'Require Human Approval',
  'Classify & Draft Only',
  'Disabled',
];

export function AgentPage() {
  const { agentState, setAgentLifecycle, updateAgentConfig } = useAppState();
  const [goalForm, setGoalForm] = useState(agentState.goalConfig);
  const [autonomyForm, setAutonomyForm] = useState(agentState.autonomyConfig);
  const [limitsForm, setLimitsForm] = useState(agentState.limitsConfig);
  const [goalError, setGoalError] = useState('');

  useEffect(() => {
    setGoalForm(agentState.goalConfig);
    setAutonomyForm(agentState.autonomyConfig);
    setLimitsForm(agentState.limitsConfig);
  }, [agentState.goalConfig, agentState.autonomyConfig, agentState.limitsConfig]);

  const tone = STATUS_TONE[agentState.status] || 'neutral';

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
      maxFollowUps: Number(limitsForm.maxFollowUps) || 3,
      minLeadScore: Number(limitsForm.minLeadScore) || 75,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent Control Center"
        description="Persist agent goals, autonomy boundaries, execution limits, and lifecycle state in Supabase PostgreSQL."
        demoLabel="Persisted Configuration"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {agentState.status === 'Idle' || agentState.status === 'Stopped' ? (
              <Button variant="primary" onClick={() => setAgentLifecycle('Running')}>
                <Play className="h-3.5 w-3.5" />
                Start Agent
              </Button>
            ) : agentState.status === 'Paused' ? (
              <Button variant="primary" onClick={() => setAgentLifecycle('Running')}>
                <Play className="h-3.5 w-3.5" />
                Resume Agent
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setAgentLifecycle('Paused')}>
                <Pause className="h-3.5 w-3.5" />
                Pause Agent
              </Button>
            )}
            <Button
              variant="danger"
              disabled={agentState.status === 'Stopped'}
              onClick={() => setAgentLifecycle('Stopped')}
            >
              <Square className="h-3.5 w-3.5" />
              Stop
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2.5 rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
        <AlertCircle className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          Phase 3 Persistence Active: Configuration and status changes save to PostgreSQL. Gemini AI reasoning and BullMQ autonomous orchestration arrive in Phases 4 &amp; 8.
        </span>
      </div>

      {/* Agent Overview + Simulated Activity Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <CardTitle>Agent Overview</CardTitle>
            </div>
            <Badge tone={tone}>
              <StatusIndicator label={agentState.status} tone={tone} pulse={agentState.status === 'Running'} />
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">Current Goal</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">{agentState.currentGoal}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                <p className="text-[11px] text-slate-400 uppercase tracking-wider">Current Task</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">{agentState.currentTask}</p>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">Simulated Cycle Progress</span>
                <span className="font-semibold text-cyan-300">{agentState.progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
                  style={{ width: `${agentState.progressPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Next action: <span className="text-slate-200">{agentState.nextAction}</span>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-blue-400" />
              <CardTitle>Simulated Agent Activity</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="max-h-72 divide-y divide-slate-800/70 overflow-y-auto p-0">
            {agentState.simulatedMilestones.map((ms) => (
              <div key={ms.id} className="px-5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="info">{ms.stage}</Badge>
                  <span className="text-[10px] text-slate-500">{ms.time}</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-300">{ms.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Goal Configuration */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-cyan-400" />
            <div>
              <CardTitle>Goal Configuration</CardTitle>
              <CardDescription>Define the target customer profile and outreach objective</CardDescription>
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
                <CardTitle>Autonomy Configuration</CardTitle>
                <CardDescription>Approval gates for each stage of the workflow</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveAutonomy} className="space-y-4">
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
                <CardTitle>Agent Execution Limits</CardTitle>
                <CardDescription>Daily safety ceilings and active schedule window</CardDescription>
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
                  label="Maximum Follow-ups"
                  type="number"
                  min={0}
                  max={10}
                  value={limitsForm.maxFollowUps}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, maxFollowUps: e.target.value }))}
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
                  label="Working Hours Start"
                  type="time"
                  value={limitsForm.workingHoursStart}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, workingHoursStart: e.target.value }))}
                />
                <Input
                  label="Working Hours End"
                  type="time"
                  value={limitsForm.workingHoursEnd}
                  onChange={(e) => setLimitsForm((p) => ({ ...p, workingHoursEnd: e.target.value }))}
                />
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
    </div>
  );
}
