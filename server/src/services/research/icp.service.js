import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/AppError.js';
import { recordActivity } from '../activity.service.js';
import { buildDefaultIcpData, DEFAULT_QUALIFICATION_WEIGHTS } from './icpDefaults.js';

function normalizeIcpProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    businessRequirements: profile.businessRequirements || '',
    customerPainPoints: Array.isArray(profile.customerPainPoints) ? profile.customerPainPoints : [],
    qualificationWeights: {
      ...DEFAULT_QUALIFICATION_WEIGHTS,
      ...(profile.qualificationWeights || {}),
    },
  };
}

export async function getOrCreateDefaultIcp(userId) {
  let profile = await prisma.icpProfile.findFirst({
    where: { userId, isDefault: true },
    orderBy: { createdAt: 'asc' },
  });

  if (!profile) {
    profile = await prisma.icpProfile.create({
      data: buildDefaultIcpData(userId),
    });
  }

  return normalizeIcpProfile(profile);
}

export async function updateDefaultIcp(userId, updates) {
  const existing = await getOrCreateDefaultIcp(userId);

  const nextHigh = updates.minHighFitScore ?? existing.minHighFitScore;
  const nextMod = updates.minModerateFitScore ?? existing.minModerateFitScore;
  const nextLow = updates.minLowFitScore ?? existing.minLowFitScore;

  if (nextLow >= nextMod || nextMod >= nextHigh) {
    throw new AppError(
      'Score thresholds must satisfy: Low Fit < Moderate Fit < High Fit.',
      400,
      'INVALID_ICP_THRESHOLDS'
    );
  }

  const updated = await prisma.icpProfile.update({
    where: { id: existing.id },
    data: updates,
  });

  await recordActivity({
    userId,
    action: 'ICP configuration updated',
    description: `Updated ICP qualification criteria (${updated.name}).`,
    entityType: 'IcpProfile',
    entityId: updated.id,
    status: 'INFO',
    agentName: 'ICP Qualification Engine',
  });

  return normalizeIcpProfile(updated);
}
