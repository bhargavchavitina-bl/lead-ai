import { prisma } from '../db/prisma.js';
import { recordActivity } from './activity.service.js';

const DEFAULT_AGENT_CONFIG = {
  agentName: 'Atlas B2B Scout v1',
  status: 'PAUSED',
  goal: 'Discover and qualify mid-market B2B prospects for AI automation',
  targetIndustry: 'FinTech & SaaS, Logistics',
  targetCountry: 'United States',
  companySize: '50-500 employees',
  targetCustomerProfile:
    'VP Finance, Controller, Director of Operations managing manual workflows',
  servicesOffered: 'Custom AI workflow automation and document triage systems',
  targetLeadCount: 25,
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

export async function updateAgentConfig(userId, updates) {
  const current = await getOrCreateAgentConfig(userId);

  const updated = await prisma.agentConfiguration.update({
    where: { userId },
    data: updates,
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
