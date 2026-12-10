import { prisma } from '../../db/prisma.js';

export function getUsageDateKey(timezone = 'UTC', now = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export async function getOrCreateDailyUsage(userId, timezone = 'UTC', dateKey = null) {
  const usageDate = dateKey || getUsageDateKey(timezone);
  return prisma.agentDailyUsage.upsert({
    where: { userId_usageDate: { userId, usageDate } },
    create: { userId, usageDate },
    update: {},
  });
}

export async function incrementDailyUsage(userId, deltas = {}, timezone = 'UTC', dateKey = null) {
  const usageDate = dateKey || getUsageDateKey(timezone);
  const fields = [
    'leadsDiscovered',
    'researchJobsRun',
    'leadsQualified',
    'outreachGenerated',
    'emailsSent',
    'aiCallsUsed',
    'estimatedTokens',
    'actionsExecuted',
  ];

  const createData = { userId, usageDate };
  const updateData = {};

  for (const field of fields) {
    const val = Math.max(0, Math.round(Number(deltas[field]) || 0));
    if (val > 0) {
      createData[field] = val;
      updateData[field] = { increment: val };
    }
  }

  return prisma.agentDailyUsage.upsert({
    where: { userId_usageDate: { userId, usageDate } },
    create: createData,
    update: updateData,
  });
}

export async function getUsageSummary(userId, agentConfig, timezone = 'UTC') {
  const usageDate = getUsageDateKey(timezone);
  const [today, history] = await Promise.all([
    getOrCreateDailyUsage(userId, timezone, usageDate),
    prisma.agentDailyUsage.findMany({
      where: { userId },
      orderBy: { usageDate: 'desc' },
      take: 7,
    }),
  ]);

  const limits = {
    dailyLeadLimit: agentConfig?.dailyLeadLimit ?? 30,
    dailyEmailLimit: agentConfig?.dailyEmailLimit ?? 25,
    dailyAiCallLimit: agentConfig?.dailyAiCallLimit ?? 40,
    dailyActionLimit: agentConfig?.dailyActionLimit ?? 60,
    dailyTokenBudget: agentConfig?.dailyTokenBudget ?? 150000,
  };

  return {
    usageDate,
    timezone,
    today,
    limits,
    remaining: {
      leads: Math.max(0, limits.dailyLeadLimit - today.leadsDiscovered),
      emails: Math.max(0, limits.dailyEmailLimit - today.emailsSent),
      aiCalls: Math.max(0, limits.dailyAiCallLimit - today.aiCallsUsed),
      actions: Math.max(0, limits.dailyActionLimit - today.actionsExecuted),
      tokens: Math.max(0, limits.dailyTokenBudget - today.estimatedTokens),
    },
    history: history.reverse(),
  };
}
