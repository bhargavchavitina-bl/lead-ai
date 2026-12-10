import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  MailCheck,
  Percent,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ActivityFeed } from '../components/dashboard/ActivityFeed.jsx';
import { AgentStatusCard } from '../components/dashboard/AgentStatusCard.jsx';
import { CampaignSummary } from '../components/dashboard/CampaignSummary.jsx';
import { ChartCard } from '../components/dashboard/ChartCard.jsx';
import { MetricCard } from '../components/dashboard/MetricCard.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

export function DashboardPage() {
  const {
    leads,
    campaigns,
    outreachEmails,
    inboxConversations,
    followUps,
    activityLogs,
    agentState,
    agentMonitor,
    derivedMetrics,
    overviewCharts,
    setAgentLifecycle,
    triggerAgentRun,
    notify,
  } = useAppState();

  const campaignChartData = campaigns.map((c) => ({
    name: c.name.split(' ').slice(0, 2).join(' '),
    leads: c.leadCount ?? leads.filter((l) => l.campaignId === c.id).length,
    sent: c.sentCount ?? outreachEmails.filter((e) => e.campaignId === c.id && e.status === 'Sent').length,
    replies: c.replyCount ?? inboxConversations.filter((r) => r.campaignId === c.id).length,
  }));

  const upcomingFollowUps = followUps
    .filter((f) => ['Due Today', 'Upcoming', 'Scheduled'].includes(f.status))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Overview"
        description="Live pipeline metrics, outreach performance, and bounded agent configuration backed by Supabase PostgreSQL."
        demoLabel="PostgreSQL Live"
        actions={
          <>
            <Link to="/agent">
              <Button variant="secondary">AI Agent</Button>
            </Link>
            <Link to="/outreach?tab=campaigns">
              <Button variant="primary">Manage Outreach</Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Total Leads"
          value={derivedMetrics.totalLeads}
          trend="DB Live"
          comparison="persisted records"
          icon={Users}
          accentClass="text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
        />
        <MetricCard
          title="Qualified Leads"
          value={derivedMetrics.qualifiedLeads}
          trend="DB Live"
          comparison="ICP qualified"
          icon={CheckCircle2}
          accentClass="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <MetricCard
          title="Emails Sent"
          value={derivedMetrics.sentEmails}
          trend="DB Live"
          comparison="outreach records"
          icon={MailCheck}
          accentClass="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
        <MetricCard
          title="Reply Rate"
          value={`${derivedMetrics.replyRate}%`}
          trend="DB Live"
          comparison={`${derivedMetrics.totalReplies} replies`}
          icon={Percent}
          accentClass="text-violet-400 bg-violet-500/10 border-violet-500/20"
        />
        <MetricCard
          title="Interested Prospects"
          value={derivedMetrics.interestedCount}
          trend="DB Live"
          comparison={`${derivedMetrics.meetingsCount} meetings/closed`}
          icon={Sparkles}
          accentClass="text-amber-400 bg-amber-500/10 border-amber-500/20"
        />
      </div>

      {/* Phase 6 Outreach & Delivery Breakdown Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          title="Pending Approvals"
          value={derivedMetrics.pendingApprovals ?? 0}
          trend="Human Gate"
          comparison={`${derivedMetrics.approvedEmails ?? 0} approved ready`}
          icon={Clock}
          accentClass="text-amber-400 bg-amber-500/10 border-amber-500/20"
        />
        <MetricCard
          title="Successful Deliveries"
          value={derivedMetrics.deliveredEmails ?? derivedMetrics.sentEmails}
          trend="DB Live"
          comparison={`${derivedMetrics.deliveryRate}% delivery rate`}
          icon={MailCheck}
          accentClass="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <MetricCard
          title="Failed / Bounced"
          value={(derivedMetrics.failedEmails ?? 0) + (derivedMetrics.bouncedEmails ?? 0)}
          trend="Gmail Status"
          comparison={`${derivedMetrics.failedEmails ?? 0} failed · ${derivedMetrics.bouncedEmails ?? 0} bounced`}
          icon={AlertTriangle}
          accentClass="text-rose-400 bg-rose-500/10 border-rose-500/20"
        />
        <MetricCard
          title="Follow-ups Scheduled"
          value={derivedMetrics.scheduledFollowUps ?? 0}
          trend="DB Live"
          comparison="active follow-up steps"
          icon={CalendarClock}
          accentClass="text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title="Lead Acquisition & Outreach Performance"
            description="Timeline derived from persisted PostgreSQL lead and outreach timestamps"
          >
            {overviewCharts.timeline.length === 0 ? (
              <EmptyState
                title="No timeline records yet"
                description="Create leads or outreach entries to populate your database activity chart."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overviewCharts.timeline} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="leadsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="sentGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="leads"
                    name="Leads"
                    stroke="#22d3ee"
                    fill="url(#leadsGrad)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="qualified"
                    name="Qualified"
                    stroke="#10b981"
                    fillOpacity={0}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="sent"
                    name="Emails Sent"
                    stroke="#3b82f6"
                    fill="url(#sentGrad)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        <AgentStatusCard
          agentState={agentState}
          agentMonitor={agentMonitor}
          onStart={() => setAgentLifecycle('Running')}
          onPause={() => setAgentLifecycle('Paused')}
          onResume={() => setAgentLifecycle('Running')}
          onStop={() => setAgentLifecycle('Stopped')}
          onRunCycle={() =>
            triggerAgentRun({ maxTasks: 8 }).catch((err) =>
              notify('Run Skipped', err.message, 'warning')
            )
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title="Campaign Performance Overview"
            description="Aggregated leads, sent emails, and replies per campaign"
            heightClass="h-64"
          >
            {campaignChartData.length === 0 ? (
              <EmptyState
                title="No campaigns yet"
                description="Create a campaign to track outreach performance."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={campaignChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f1629',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="leads" name="Leads" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="sent" name="Sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="replies" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </ChartCard>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-cyan-400" />
              <CardTitle>Upcoming Follow-ups</CardTitle>
            </div>
            <Link to="/outreach?tab=followups" className="text-xs font-medium text-cyan-400 hover:text-cyan-300">
              Schedule &rarr;
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-800/70 p-0">
            {upcomingFollowUps.length === 0 ? (
              <p className="p-5 text-xs text-slate-500">No upcoming follow-ups scheduled.</p>
            ) : (
              upcomingFollowUps.map((fu) => (
                <div key={fu.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">
                      {fu.leadName} &middot; {fu.company}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      Follow-up #{fu.followUpNumber} &middot; {fu.scheduledDate}
                    </p>
                  </div>
                  <Badge tone={fu.status === 'Due Today' ? 'warning' : 'cyan'}>{fu.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CampaignSummary
          campaigns={campaigns}
          leads={leads}
          outreachEmails={outreachEmails}
          inboxConversations={inboxConversations}
        />
        <ActivityFeed logs={activityLogs} limit={5} />
      </div>
    </div>
  );
}
