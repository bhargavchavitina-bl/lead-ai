import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';
import { generateOutreachDraft } from './outreach.service.js';

const INTERESTED_CLASSIFICATIONS = new Set([
  'INTERESTED',
  'MEETING_REQUEST',
  'PRICING_INQUIRY',
]);

function summarizeCampaignCounts(outreachEmails = [], conversations = []) {
  const sentCount = outreachEmails.filter((e) => e.status === 'SENT' || e.status === 'BOUNCED').length;
  const deliveredCount = outreachEmails.filter(
    (e) => e.status === 'SENT' && e.deliveryStatus !== 'BOUNCED'
  ).length;
  const bouncedCount = outreachEmails.filter(
    (e) => e.status === 'BOUNCED' || e.deliveryStatus === 'BOUNCED'
  ).length;
  const pendingApprovalCount = outreachEmails.filter((e) => e.status === 'PENDING_APPROVAL').length;
  const approvedCount = outreachEmails.filter((e) => e.status === 'APPROVED').length;
  const failedCount = outreachEmails.filter((e) => e.status === 'FAILED').length;
  const replyCount = conversations.length;
  const interestedCount = conversations.filter((c) =>
    INTERESTED_CLASSIFICATIONS.has(c.classification)
  ).length;
  const replyRate = sentCount > 0 ? Math.round((replyCount / sentCount) * 100) : 0;

  return {
    sentCount,
    deliveredCount,
    bouncedCount,
    pendingApprovalCount,
    approvedCount,
    failedCount,
    replyCount,
    interestedCount,
    replyRate,
  };
}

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
      outreachEmails: { select: { status: true, deliveryStatus: true } },
      conversations: { select: { classification: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const items = campaigns.map(({ _count, outreachEmails, conversations, ...camp }) => ({
    ...camp,
    leadCount: _count.leads,
    ...summarizeCampaignCounts(outreachEmails, conversations),
  }));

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
          email: true,
          leadStatus: true,
          qualificationStatus: true,
          priorityLevel: true,
          leadScore: true,
          optedOut: true,
          company: { select: { name: true } },
        },
      },
      outreachEmails: {
        select: {
          id: true,
          leadId: true,
          status: true,
          deliveryStatus: true,
          sentAt: true,
          subject: true,
        },
      },
      conversations: { select: { id: true, leadId: true, classification: true } },
    },
  });

  if (!campaign) {
    await assertOwnedRecord(prisma.campaign, id, userId, 'Campaign');
  }

  const { outreachEmails, conversations, ...rest } = campaign;
  const counts = summarizeCampaignCounts(outreachEmails, conversations);

  const leadProgress = rest.leads.map((l) => {
    const leadEmails = outreachEmails.filter((e) => e.leadId === l.id);
    const leadConv = conversations.find((c) => c.leadId === l.id);
    const latestEmail = leadEmails[leadEmails.length - 1] || null;
    return {
      leadId: l.id,
      outreachStatus: latestEmail?.status || 'NONE',
      outreachEmailId: latestEmail?.id || null,
      replyClassification: leadConv?.classification || null,
    };
  });

  return {
    ...rest,
    leadCount: rest.leads.length,
    leadProgress,
    ...counts,
  };
}

export async function createCampaign(userId, data) {
  if (data.status === 'ACTIVE') {
    throw new AppError(
      'Campaigns cannot be created directly as Active. Create as Draft or Pending Approval first.',
      400,
      'CAMPAIGN_AUTO_ACTIVATION_BLOCKED'
    );
  }

  const campaign = await prisma.campaign.create({
    data: {
      ...data,
      status: data.status || 'DRAFT',
      userId,
    },
  });

  await recordActivity({
    userId,
    action: 'Campaign created',
    description: `Created campaign "${campaign.name}" (${campaign.status}).`,
    entityType: 'Campaign',
    entityId: campaign.id,
    status: 'SUCCESS',
  });

  return {
    ...campaign,
    leadCount: 0,
    sentCount: 0,
    deliveredCount: 0,
    bouncedCount: 0,
    pendingApprovalCount: 0,
    approvedCount: 0,
    failedCount: 0,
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

export async function attachLeadsToCampaign(userId, campaignId, leadIds = []) {
  const campaign = await assertOwnedRecord(prisma.campaign, campaignId, userId, 'Campaign');
  const ownedLeads = await prisma.lead.findMany({
    where: {
      userId,
      id: { in: leadIds },
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      optedOut: true,
      leadStatus: true,
    },
  });

  const eligibleIds = ownedLeads
    .filter((l) => !l.optedOut && l.leadStatus !== 'SUPPRESSED')
    .map((l) => l.id);
  const skippedOptOutCount = ownedLeads.length - eligibleIds.length;

  if (eligibleIds.length > 0) {
    await prisma.lead.updateMany({
      where: { userId, id: { in: eligibleIds } },
      data: { campaignId: campaign.id },
    });
  }

  await recordActivity({
    userId,
    action: 'Campaign leads updated',
    description: `Attached ${eligibleIds.length} lead(s) to "${campaign.name}".`,
    entityType: 'Campaign',
    entityId: campaign.id,
    status: 'INFO',
  });

  const updated = await getCampaignById(userId, campaign.id);
  return {
    campaign: updated,
    attachedCount: eligibleIds.length,
    skippedOptOutCount,
  };
}

/**
 * Batch-generate personalized initial AI outreach drafts (Pending Approval) for leads in a campaign.
 */
export async function generateCampaignOutreachEmails(
  userId,
  campaignId,
  { leadIds = null, regenerateExisting = false, limit = 25 } = {},
  deps = {}
) {
  const campaign = await assertOwnedRecord(prisma.campaign, campaignId, userId, 'Campaign');

  const candidateLeads = await prisma.lead.findMany({
    where: {
      userId,
      ...(Array.isArray(leadIds) && leadIds.length > 0
        ? { id: { in: leadIds } }
        : { campaignId: campaign.id }),
    },
    include: {
      outreachEmails: {
        where: { campaignId: campaign.id },
        select: { id: true, status: true },
      },
    },
    take: Math.min(Number(limit) || 25, 50),
  });

  const generated = [];
  const skipped = [];

  for (const lead of candidateLeads) {
    if (lead.optedOut || lead.leadStatus === 'SUPPRESSED') {
      skipped.push({ leadId: lead.id, reason: 'OPTED_OUT' });
      continue;
    }
    if (!lead.email) {
      skipped.push({ leadId: lead.id, reason: 'MISSING_EMAIL' });
      continue;
    }
    if (lead.leadScore < campaign.minimumLeadScore) {
      skipped.push({ leadId: lead.id, reason: 'BELOW_SCORE_THRESHOLD' });
      continue;
    }
    if (!regenerateExisting && lead.outreachEmails.length > 0) {
      skipped.push({ leadId: lead.id, reason: 'EXISTING_OUTREACH' });
      continue;
    }

    if (lead.campaignId !== campaign.id) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: { campaignId: campaign.id },
      });
    }

    const email = await generateOutreachDraft(
      userId,
      {
        leadId: lead.id,
        campaignId: campaign.id,
        emailType: 'INITIAL',
        tone: campaign.emailTone,
      },
      deps
    );
    generated.push(email);
  }

  if (generated.length > 0 && ['DRAFT', 'READY'].includes(campaign.status)) {
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { status: 'PENDING_APPROVAL' },
    });
  }

  return {
    generated,
    skipped,
    campaign: await getCampaignById(userId, campaign.id),
  };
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
