import { prisma } from '../db/prisma.js';
import { getOrCreateAgentConfig } from './agent.service.js';
import { listCampaigns } from './campaigns.service.js';

const INTERESTED_CLASSIFICATIONS = new Set([
  'INTERESTED',
  'MEETING_REQUEST',
  'PRICING_INQUIRY',
]);

export async function getDashboardOverview(userId) {
  const [
    leads,
    outreachEmails,
    conversations,
    allFollowUps,
    upcomingFollowUps,
    recentActivity,
    agentConfig,
    campaignsResult,
  ] = await Promise.all([
    prisma.lead.findMany({
      where: { userId },
      select: { id: true, leadScore: true, leadStatus: true, qualificationStatus: true, createdAt: true },
    }),
    prisma.outreachEmail.findMany({
      where: { userId },
      select: { id: true, status: true, deliveryStatus: true, sentAt: true, createdAt: true },
    }),
    prisma.conversation.findMany({
      where: { userId },
      select: { id: true, classification: true, unread: true, status: true },
    }),
    prisma.followUp.findMany({
      where: { userId },
      select: { id: true, status: true },
    }),
    prisma.followUp.findMany({
      where: {
        userId,
        status: { in: ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'] },
      },
      include: {
        lead: {
          select: {
            firstName: true,
            lastName: true,
            company: { select: { name: true } },
          },
        },
      },
      orderBy: { scheduledAt: 'asc' },
      take: 5,
    }),
    prisma.activityLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    getOrCreateAgentConfig(userId),
    listCampaigns(userId),
  ]);

  const totalLeads = leads.length;
  const qualifiedLeads = leads.filter(
    (l) =>
      l.qualificationStatus === 'QUALIFIED' ||
      ['QUALIFIED', 'CONTACTED', 'INTERESTED', 'MEETING', 'CLOSED'].includes(l.leadStatus)
  ).length;

  const sentEmails = outreachEmails.filter(
    (e) => e.status === 'SENT' || e.status === 'BOUNCED'
  ).length;
  const deliveredEmails = outreachEmails.filter(
    (e) => e.status === 'SENT' && e.deliveryStatus !== 'BOUNCED'
  ).length;
  const bouncedEmails = outreachEmails.filter(
    (e) => e.status === 'BOUNCED' || e.deliveryStatus === 'BOUNCED'
  ).length;
  const failedEmails = outreachEmails.filter((e) => e.status === 'FAILED').length;
  const pendingApprovals = outreachEmails.filter((e) => e.status === 'PENDING_APPROVAL').length;
  const approvedEmails = outreachEmails.filter((e) => e.status === 'APPROVED').length;
  const scheduledFollowUps = allFollowUps.filter((f) =>
    ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'].includes(f.status)
  ).length;

  const totalAttempts = deliveredEmails + bouncedEmails + failedEmails;
  const deliveryRate = totalAttempts > 0 ? Math.round((deliveredEmails / totalAttempts) * 100) : 100;

  const totalReplies = conversations.length;
  const interestedCount = conversations.filter((c) =>
    INTERESTED_CLASSIFICATIONS.has(c.classification)
  ).length;
  const meetingsCount = leads.filter((l) => ['MEETING', 'CLOSED'].includes(l.leadStatus)).length;

  const replyRate = sentEmails > 0 ? Math.min(100, Math.round((totalReplies / sentEmails) * 100)) : 0;
  const interestedReplyRate =
    totalReplies > 0 ? Math.round((interestedCount / totalReplies) * 100) : 0;
  const conversionRate =
    totalLeads > 0 ? Math.round((meetingsCount / totalLeads) * 100) : 0;

  // Derived score brackets
  const scoreBuckets = [
    { range: '0-59', count: 0 },
    { range: '60-74', count: 0 },
    { range: '75-84', count: 0 },
    { range: '85-100', count: 0 },
  ];
  for (const lead of leads) {
    if (lead.leadScore < 60) scoreBuckets[0].count += 1;
    else if (lead.leadScore < 75) scoreBuckets[1].count += 1;
    else if (lead.leadScore < 85) scoreBuckets[2].count += 1;
    else scoreBuckets[3].count += 1;
  }

  // Derived reply classification counts
  const replyCounts = {};
  for (const conv of conversations) {
    replyCounts[conv.classification] = (replyCounts[conv.classification] || 0) + 1;
  }
  const replyDistribution = Object.entries(replyCounts).map(([name, value]) => ({
    name,
    value,
  }));

  // Derived timeline series grouped by YYYY-MM-DD from real DB timestamps
  const dayBuckets = new Map();
  const addToDay = (dateVal, field) => {
    const key = new Date(dateVal).toISOString().slice(5, 10);
    if (!dayBuckets.has(key)) {
      dayBuckets.set(key, { label: key, leads: 0, qualified: 0, sent: 0, replies: 0 });
    }
    dayBuckets.get(key)[field] += 1;
  };

  for (const l of leads) {
    addToDay(l.createdAt, 'leads');
    if (l.qualificationStatus === 'QUALIFIED') addToDay(l.createdAt, 'qualified');
  }
  for (const e of outreachEmails) {
    if (e.status === 'SENT' || e.status === 'BOUNCED') addToDay(e.sentAt || e.createdAt, 'sent');
  }

  const timeline = Array.from(dayBuckets.values()).sort((a, b) =>
    a.label.localeCompare(b.label)
  );

  return {
    metrics: {
      totalLeads,
      qualifiedLeads,
      sentEmails,
      deliveredEmails,
      bouncedEmails,
      failedEmails,
      pendingApprovals,
      approvedEmails,
      scheduledFollowUps,
      deliveryRate,
      totalReplies,
      replyRate,
      interestedCount,
      interestedReplyRate,
      meetingsCount,
      conversionRate,
    },
    campaigns: campaignsResult.items,
    upcomingFollowUps,
    recentActivity,
    agentConfig,
    charts: {
      timeline,
      scoreBuckets,
      replyDistribution,
    },
  };
}
