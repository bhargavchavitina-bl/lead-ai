import { prisma } from '../db/prisma.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';

const INTERESTED_CLASSIFICATIONS = new Set([
  'INTERESTED',
  'MEETING_REQUEST',
  'PRICING_INQUIRY',
]);

export async function listCampaigns(userId, query = {}) {
  const { search = '', status = 'all' } = query;

  const where = {
    userId,
    ...(status !== 'all' ? { status } : {}),
    ...(search.trim()
      ? {
          OR: [
            { name: { contains: search.trim(), mode: 'insensitive' } },
            { targetIndustry: { contains: search.trim(), mode: 'insensitive' } },
            { targetCountry: { contains: search.trim(), mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const campaigns = await prisma.campaign.findMany({
    where,
    include: {
      _count: { select: { leads: true } },
      outreachEmails: { select: { status: true } },
      conversations: { select: { classification: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const items = campaigns.map(({ _count, outreachEmails, conversations, ...camp }) => {
    const sentCount = outreachEmails.filter((e) => e.status === 'SENT').length;
    const replyCount = conversations.length;
    const interestedCount = conversations.filter((c) =>
      INTERESTED_CLASSIFICATIONS.has(c.classification)
    ).length;
    const replyRate = sentCount > 0 ? Math.round((replyCount / sentCount) * 100) : 0;

    return {
      ...camp,
      leadCount: _count.leads,
      sentCount,
      replyCount,
      interestedCount,
      replyRate,
    };
  });

  return { items };
}

export async function getCampaignById(userId, id) {
  const campaign = await prisma.campaign.findFirst({
    where: { id, userId },
    include: {
      leads: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          leadStatus: true,
          leadScore: true,
          company: { select: { name: true } },
        },
      },
      outreachEmails: { select: { status: true } },
      conversations: { select: { classification: true } },
    },
  });

  if (!campaign) {
    await assertOwnedRecord(prisma.campaign, id, userId, 'Campaign');
  }

  const { outreachEmails, conversations, ...rest } = campaign;
  const sentCount = outreachEmails.filter((e) => e.status === 'SENT').length;
  const replyCount = conversations.length;
  const interestedCount = conversations.filter((c) =>
    INTERESTED_CLASSIFICATIONS.has(c.classification)
  ).length;

  return {
    ...rest,
    leadCount: rest.leads.length,
    sentCount,
    replyCount,
    interestedCount,
    replyRate: sentCount > 0 ? Math.round((replyCount / sentCount) * 100) : 0,
  };
}

export async function createCampaign(userId, data) {
  const campaign = await prisma.campaign.create({
    data: { ...data, userId },
  });

  await recordActivity({
    userId,
    action: 'Campaign created',
    description: `Created campaign "${campaign.name}".`,
    entityType: 'Campaign',
    entityId: campaign.id,
    status: 'SUCCESS',
  });

  return {
    ...campaign,
    leadCount: 0,
    sentCount: 0,
    replyCount: 0,
    interestedCount: 0,
    replyRate: 0,
  };
}

export async function updateCampaign(userId, id, data) {
  await assertOwnedRecord(prisma.campaign, id, userId, 'Campaign');
  await prisma.campaign.update({
    where: { id },
    data,
  });
  return getCampaignById(userId, id);
}

export async function deleteCampaign(userId, id) {
  const existing = await assertOwnedRecord(prisma.campaign, id, userId, 'Campaign');
  await prisma.campaign.delete({ where: { id } });

  await recordActivity({
    userId,
    action: 'Campaign deleted',
    description: `Deleted campaign "${existing.name}".`,
    entityType: 'Campaign',
    entityId: id,
    status: 'WARNING',
  });
}
