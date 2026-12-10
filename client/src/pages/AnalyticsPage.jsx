import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  MailCheck,
  Percent,
  Send,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '../components/dashboard/ChartCard.jsx';
import { MetricCard } from '../components/dashboard/MetricCard.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';
import { Select } from '../components/ui/Select.jsx';
import { useAppState } from '../context/AppStateContext.jsx';

const PIE_COLORS = ['#22d3ee', '#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#f43f5e', '#64748b'];

export function AnalyticsPage() {
  const { leads, campaigns, outreachEmails, inboxConversations, followUps, overviewCharts } =
    useAppState();
  const [dateRange, setDateRange] = useState('30d');
  const [campaignFilter, setCampaignFilter] = useState('all');

  const scopedLeads = useMemo(
    () => (campaignFilter === 'all' ? leads : leads.filter((l) => l.campaignId === campaignFilter)),
    [leads, campaignFilter]
  );

  const scopedEmails = useMemo(
    () =>
      campaignFilter === 'all'
        ? outreachEmails
        : outreachEmails.filter((e) => e.campaignId === campaignFilter),
    [outreachEmails, campaignFilter]
  );

  const scopedReplies = useMemo(
    () =>
      campaignFilter === 'all'
        ? inboxConversations
        : inboxConversations.filter((c) => c.campaignId === campaignFilter),
    [inboxConversations, campaignFilter]
  );

  const metrics = useMemo(() => {
    const discovered = scopedLeads.length;
    const qualified = scopedLeads.filter((l) =>
      ['Qualified', 'Contacted', 'Interested', 'Meeting', 'Closed'].includes(l.status)
    ).length;
    const sent = scopedEmails.filter((e) => e.status === 'Sent' || e.status === 'Bounced').length;
    const delivered = scopedEmails.filter(
      (e) => e.status === 'Sent' && e.deliveryStatus !== 'BOUNCED'
    ).length;
    const bounced = scopedEmails.filter(
      (e) => e.status === 'Bounced' || e.deliveryStatus === 'BOUNCED'
    ).length;
    const pendingApprovals = scopedEmails.filter((e) => e.status === 'Pending Approval').length;
    const failed = scopedEmails.filter((e) => e.status === 'Failed').length;
    const scheduledFollowUps = (
      campaignFilter === 'all'
        ? followUps
        : followUps.filter((f) => f.campaignId === campaignFilter)
    ).filter((f) =>
      ['Pending Approval', 'Approved', 'Due Today', 'Upcoming', 'Scheduled'].includes(f.status)
    ).length;
    const attempts = delivered + bounced + failed;
    const deliveryRate = attempts > 0 ? Math.round((delivered / attempts) * 100) : 100;
    const replies = scopedReplies.length;
    const replyRate = sent > 0 ? Math.min(100, Math.round((replies / sent) * 100)) : 0;
    const interested = scopedReplies.filter((c) =>
      ['Interested', 'Meeting Request', 'Pricing Inquiry'].includes(c.classification)
    ).length;
    const interestedRate = replies > 0 ? Math.round((interested / replies) * 100) : 0;
    const meetings = scopedLeads.filter((l) => ['Meeting', 'Closed'].includes(l.status)).length;
    const conversionRate = discovered > 0 ? Math.round((meetings / discovered) * 100) : 0;

    return {
      discovered,
      qualified,
      sent,
      delivered,
      bounced,
      failed,
      pendingApprovals,
      scheduledFollowUps,
      deliveryRate,
      replies,
      replyRate,
      interested,
      interestedRate,
      meetings,
      conversionRate,
    };
  }, [scopedLeads, scopedEmails, scopedReplies, followUps, campaignFilter]);

  const seriesData = useMemo(() => {
    const base = overviewCharts.timeline || [];
    if (dateRange === '7d') return base.slice(-7);
    if (dateRange === '30d') return base.slice(-30);
    return base;
  }, [overviewCharts.timeline, dateRange]);

  const replyDistribution = useMemo(() => {
    const counts = {};
    for (const conv of scopedReplies) {
      counts[conv.classification] = (counts[conv.classification] || 0) + 1;
    }
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [scopedReplies]);

  const campaignComparison = useMemo(() => {
    return campaigns.map((c) => ({
      name: c.name.split(' ').slice(0, 2).join(' '),
      leads: c.leadCount ?? leads.filter((l) => l.campaignId === c.id).length,
      sent: c.sentCount ?? outreachEmails.filter((e) => e.campaignId === c.id && e.status === 'Sent').length,
      replies: c.replyCount ?? inboxConversations.filter((r) => r.campaignId === c.id).length,
    }));
  }, [campaigns, leads, outreachEmails, inboxConversations]);

  const qualificationBuckets = useMemo(() => {
    const buckets = [
      { range: '0-59', count: 0 },
      { range: '60-74', count: 0 },
      { range: '75-84', count: 0 },
      { range: '85-100', count: 0 },
    ];
    for (const l of scopedLeads) {
      if (l.leadScore < 60) buckets[0].count += 1;
      else if (l.leadScore < 75) buckets[1].count += 1;
      else if (l.leadScore < 85) buckets[2].count += 1;
      else buckets[3].count += 1;
    }
    return buckets;
  }, [scopedLeads]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Real pipeline conversion, outreach delivery, reply intent distribution, and campaign benchmarks from PostgreSQL."
        demoLabel="Database Aggregated"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-48">
              <Select
                aria-label="Filter by campaign"
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Campaigns' },
                  ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
            <div className="w-36">
              <Select
                aria-label="Select date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                options={[
                  { value: '7d', label: 'Last 7 Days' },
                  { value: '30d', label: 'Last 30 Days' },
                  { value: '90d', label: 'Last 90 Days' },
                  { value: 'all', label: 'All Time' },
                ]}
              />
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard title="Leads Discovered" value={metrics.discovered} trend="DB" comparison="persisted" icon={Users} />
        <MetricCard
          title="Leads Qualified"
          value={metrics.qualified}
          trend="DB"
          comparison="qualified"
          icon={CheckCircle2}
          accentClass="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <MetricCard
          title="Emails Sent"
          value={metrics.sent}
          trend="DB"
          comparison={`${metrics.delivered} delivered`}
          icon={Send}
          accentClass="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
        <MetricCard
          title="Pending Approvals"
          value={metrics.pendingApprovals}
          trend="Queue"
          comparison="awaiting operator sign-off"
          icon={Clock}
          accentClass="text-amber-400 bg-amber-500/10 border-amber-500/20"
        />
        <MetricCard
          title="Delivery Rate"
          value={`${metrics.deliveryRate}%`}
          trend="DB"
          comparison={`${metrics.failed} failed · ${metrics.bounced} bounced`}
          icon={MailCheck}
          accentClass="text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
        />
        <MetricCard
          title="Replies Received"
          value={metrics.replies}
          trend={`${metrics.replyRate}% rate`}
          comparison={`${metrics.interested} interested (${metrics.interestedRate}%)`}
          icon={Percent}
          accentClass="text-violet-400 bg-violet-500/10 border-violet-500/20"
        />
        <MetricCard
          title="Follow-ups Scheduled"
          value={metrics.scheduledFollowUps}
          trend="DB"
          comparison="active follow-up sequence"
          icon={CalendarClock}
          accentClass="text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
        />
        <MetricCard
          title="Failed / Bounced"
          value={metrics.failed + metrics.bounced}
          trend="Errors"
          comparison={`${metrics.failed} failed · ${metrics.bounced} bounced`}
          icon={AlertTriangle}
          accentClass="text-rose-400 bg-rose-500/10 border-rose-500/20"
        />
        <MetricCard
          title="Meetings"
          value={metrics.meetings}
          trend="DB"
          comparison="meeting/closed"
          icon={CalendarCheck}
          accentClass="text-cyan-400 bg-cyan-500/10 border-cyan-500/20"
        />
        <MetricCard
          title="Conversion Rate"
          value={`${metrics.conversionRate}%`}
          trend="DB"
          comparison="meetings vs leads"
          icon={TrendingUp}
          accentClass="text-blue-400 bg-blue-500/10 border-blue-500/20"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Lead Acquisition Over Time"
          description="Discovered vs qualified leads from PostgreSQL timestamps"
        >
          {seriesData.length === 0 ? (
            <EmptyState title="No timeline data" description="Add leads to see daily acquisition trends." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={seriesData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1629', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="leads" name="Discovered" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.18} />
                <Area type="monotone" dataKey="qualified" name="Qualified" stroke="#10b981" fill="#10b981" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Outreach Performance"
          description="Database-logged outreach volume by day"
        >
          {seriesData.length === 0 ? (
            <EmptyState title="No outreach timeline" description="Outreach records will appear here." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={seriesData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1629', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="sent" name="Sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="leads" name="Leads" fill="#22d3ee" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Reply Classification Distribution"
          description="Breakdown of persisted conversation classifications"
        >
          {replyDistribution.length === 0 ? (
            <EmptyState title="No replies recorded" description="Inbound conversation classifications appear here." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={replyDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                >
                  {replyDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1629', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Campaign Comparison"
          description="Leads, sent emails, and replies by campaign"
        >
          {campaignComparison.length === 0 ? (
            <EmptyState title="No campaigns yet" description="Create a campaign to view comparative performance." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignComparison} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f1629', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="leads" name="Leads" fill="#22d3ee" radius={[4, 4, 0, 0]} />
                <Bar dataKey="sent" name="Sent" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="replies" name="Replies" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="Lead Qualification Score Distribution"
        description="Count of leads grouped by ICP score bracket"
        heightClass="h-64"
        actions={<BarChart3 className="h-4 w-4 text-cyan-400" />}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={qualificationBuckets} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="range" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} allowDecimals={false} />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f1629', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
            />
            <Bar dataKey="count" name="Leads" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
