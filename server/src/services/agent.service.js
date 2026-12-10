import { prisma } from '../db/prisma.js';
import { recordActivity } from './activity.service.js';
import { getUsageSummary } from './agent/usageBudget.service.js';

const DEFAULT_AGENT_CONFIG = {
  agentName: 'Atlas B2B Scout v1',
  status: 'PAUSED',
  autonomyLevel: 'APPROVAL_REQUIRED',
  goal: 'Discover and qualify mid-market B2B prospects for AI automation',
  targetIndustry: 'FinTech & SaaS, Logistics',
  targetCountry: 'United States',
  companySize: '50-500 employees',
  targetCustomerProfile:
    'VP Finance, Controller, Director of Operations managing manual workflows',
  servicesOffered: 'Custom AI workflow automation and document triage systems',
  targetLeadCount: 25,
  dailyLeadLimit: 30,
  dailyEmailLimit: 25,
  dailyAiCallLimit: 40,
  dailyActionLimit: 60,
  dailyTokenBudget: 150000,
  autoResearchEnabled: true,
  autoQualifyEnabled: true,
  autoCampaignAssign: false,
  autoGenerateOutreach: true,
  autoSendApprovedOnly: true,
  requireHumanApprovalForSend: true,
  maxRetryAttempts: 3,
  pauseOnErrorStreak: 5,
  workingHours: { start: '08:00', end: '18:00' },
};

export async function getOrCreateAgentConfig(userId) {
  let config = await prisma.agentConfiguration.findUnique({
    where: { userId },
  });

  if (!config) {
    config = await prisma.agentConfiguration.create({
      data: { userId, ...DEFAULT_AGENT_CONFIG },
    });
  }

  return config;
}

export async function getAgentConfigWithUsage(userId) {
  const [config, user] = await Promise.all([
    getOrCreateAgentConfig(userId),
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);
  const usageSummary = await getUsageSummary(userId, config, user?.timezone || 'UTC');
  return { config, usageSummary };
}

export async function updateAgentConfig(userId, updates) {
  const current = await getOrCreateAgentConfig(userId);

  const nextData = {
    ...updates,
    ...(updates.status === 'RUNNING' ? { consecutiveErrors: 0 } : {}),
  };

  const updated = await prisma.agentConfiguration.update({
    where: { userId },
    data: nextData,
  });

  if (updates.status && updates.status !== current.status) {
    await recordActivity({
      userId,
      action: `Agent ${updates.status.toLowerCase()}`,
      description: `Agent state transitioned from ${current.status} to ${updates.status}.`,
      entityType: 'AgentConfiguration',
      entityId: updated.id,
      status: updates.status === 'RUNNING' ? 'SUCCESS' : 'WARNING',
      agentName: updated.agentName,
    });
  } else {
    await recordActivity({
      userId,
      action: 'Agent configuration updated',
      description: `Updated agent configuration for "${updated.agentName}".`,
      entityType: 'AgentConfiguration',
      entityId: updated.id,
      status: 'INFO',
      agentName: updated.agentName,
    });
  }

  return updated;
}

export async function transitionAgentLifecycle(userId, action) {
  const normalized = String(action || '').toUpperCase();
  if (normalized === 'RESET_ERRORS') {
    const current = await getOrCreateAgentConfig(userId);
    const updated = await prisma.agentConfiguration.update({
      where: { userId },
      data: { consecutiveErrors: 0 },
    });
    await recordActivity({
      userId,
      action: 'Agent circuit breaker reset',
      description: `Reset consecutive error streak (${current.consecutiveErrors} -> 0) for "${updated.agentName}".`,
      entityType: 'AgentConfiguration',
      entityId: updated.id,
      status: 'INFO',
      agentName: updated.agentName,
    });
    return updated;
  }

  const statusMap = {
    START: 'RUNNING',
    RESUME: 'RUNNING',
    PAUSE: 'PAUSED',
    STOP: 'STOPPED',
    IDLE: 'IDLE',
  };
  const nextStatus = statusMap[normalized] || 'PAUSED';
  return updateAgentConfig(userId, { status: nextStatus });
}
