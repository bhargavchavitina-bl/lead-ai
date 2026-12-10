import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';
import { classifyLeadPriority } from './research/scoringEngine.js';

export async function listLeads(userId, query = {}) {
  const {
    page = 1,
    limit = 20,
    search = '',
    industry = 'all',
    country = 'all',
    status = 'all',
    qualificationStatus = 'all',
    priority = 'all',
    minScore = 0,
    sortBy = 'score_desc',
  } = query;

  const take = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const currentPage = Math.max(Number(page) || 1, 1);
  const minLeadScore = Number(minScore) || 0;

  const companyFilter = {};
  if (industry !== 'all') companyFilter.industry = industry;
  if (country !== 'all') companyFilter.country = country;

  const where = {
    userId,
    leadScore: { gte: minLeadScore },
    ...(status !== 'all' ? { leadStatus: status } : {}),
    ...(qualificationStatus !== 'all' ? { qualificationStatus } : {}),
    ...(priority !== 'all' ? { priorityLevel: priority } : {}),
    ...(Object.keys(companyFilter).length > 0 ? { company: companyFilter } : {}),
    ...(search.trim()
      ? {
          OR: [
            { firstName: { contains: search.trim(), mode: 'insensitive' } },
            { lastName: { contains: search.trim(), mode: 'insensitive' } },
            { email: { contains: search.trim(), mode: 'insensitive' } },
            { jobTitle: { contains: search.trim(), mode: 'insensitive' } },
            { company: { name: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  let orderBy = [{ leadScore: 'desc' }];
  if (sortBy === 'score_asc') orderBy = [{ leadScore: 'asc' }];
  else if (sortBy === 'priority_desc') orderBy = [{ leadScore: 'desc' }, { updatedAt: 'desc' }];
  else if (sortBy === 'priority_asc') orderBy = [{ leadScore: 'asc' }, { updatedAt: 'desc' }];
  else if (sortBy === 'name_asc') orderBy = [{ firstName: 'asc' }];
  else if (sortBy === 'recent') orderBy = [{ lastActivityAt: 'desc' }];

  const [items, total, allCompanies, totalAll, qualifiedAll, highPriorityAll, interestedAll, scoreAgg] =
    await Promise.all([
      prisma.lead.findMany({
        where,
        include: {
          company: true,
          campaign: { select: { id: true, name: true, status: true } },
        },
        orderBy,
        skip: (currentPage - 1) * take,
        take,
      }),
      prisma.lead.count({ where }),
      prisma.company.findMany({
        where: { userId },
        select: { industry: true, country: true },
      }),
      prisma.lead.count({ where: { userId } }),
      prisma.lead.count({
        where: { userId, qualificationStatus: 'QUALIFIED' },
      }),
      prisma.lead.count({
        where: { userId, priorityLevel: 'HIGH_PRIORITY' },
      }),
      prisma.lead.count({
        where: { userId, leadStatus: { in: ['INTERESTED', 'MEETING', 'CLOSED'] } },
      }),
      prisma.lead.aggregate({
        where: { userId },
        _avg: { leadScore: true },
      }),
    ]);

  const industries = Array.from(new Set(allCompanies.map((c) => c.industry).filter(Boolean))).sort();
  const countries = Array.from(new Set(allCompanies.map((c) => c.country).filter(Boolean))).sort();

  return {
    items,
    pagination: {
      page: currentPage,
      limit: take,
      total,
      totalPages: Math.max(1, Math.ceil(total / take)),
    },
    filters: { industries, countries },
    summary: {
      total: totalAll,
      qualified: qualifiedAll,
      highPriority: highPriorityAll,
      interested: interestedAll,
      avgScore: Math.round(scoreAgg._avg.leadScore || 0),
    },
  };
}

export async function getLeadById(userId, id) {
  const lead = await prisma.lead.findFirst({
    where: { id, userId },
    include: {
      company: true,
      campaign: true,
      outreachEmails: { orderBy: { createdAt: 'desc' } },
      followUps: { orderBy: { scheduledAt: 'asc' } },
      conversations: { orderBy: { lastMessageAt: 'desc' } },
    },
  });

  if (!lead) {
    await assertOwnedRecord(prisma.lead, id, userId, 'Lead');
  }
  return lead;
}

async function assertNoDuplicateLead(userId, { email, companyId, firstName, lastName, excludeId }) {
  const trimmedEmail = email?.trim() || null;
  if (trimmedEmail) {
    const dupEmail = await prisma.lead.findFirst({
      where: {
        userId,
        email: { equals: trimmedEmail, mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (dupEmail) {
      throw new AppError(
        `A lead with email "${trimmedEmail}" already exists in your workspace.`,
        409,
        'DUPLICATE_LEAD'
      );
    }
  }

  if (companyId && firstName?.trim() && lastName?.trim()) {
    const dupContact = await prisma.lead.findFirst({
      where: {
        userId,
        companyId,
        firstName: { equals: firstName.trim(), mode: 'insensitive' },
        lastName: { equals: lastName.trim(), mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (dupContact) {
      throw new AppError(
        `Lead "${firstName.trim()} ${lastName.trim()}" already exists for this company.`,
        409,
        'DUPLICATE_LEAD'
      );
    }
  }
}

export async function createLead(userId, data) {
  if (data.companyId) {
    await assertOwnedRecord(prisma.company, data.companyId, userId, 'Company');
  }
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }

  await assertNoDuplicateLead(userId, data);

  const initialScore = data.leadScore ?? 50;
  const priorityLevel = data.priorityLevel || classifyLeadPriority(initialScore).enumValue;

  const lead = await prisma.lead.create({
    data: {
      ...data,
      email: data.email || null,
      priorityLevel,
      userId,
    },
    include: { company: true, campaign: true },
  });

  await recordActivity({
    userId,
    action: 'Lead created',
    description: `Created lead ${lead.firstName} ${lead.lastName}.`,
    entityType: 'Lead',
    entityId: lead.id,
    status: 'SUCCESS',
  });

  return lead;
}

export async function updateLead(userId, id, data) {
  const existing = await assertOwnedRecord(prisma.lead, id, userId, 'Lead');

  if (data.companyId) {
    await assertOwnedRecord(prisma.company, data.companyId, userId, 'Company');
  }
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }

  await assertNoDuplicateLead(userId, {
    email: data.email !== undefined ? data.email : existing.email,
    companyId: data.companyId !== undefined ? data.companyId : existing.companyId,
    firstName: data.firstName !== undefined ? data.firstName : existing.firstName,
    lastName: data.lastName !== undefined ? data.lastName : existing.lastName,
    excludeId: id,
  });

  const nextPriority =
    data.priorityLevel !== undefined
      ? data.priorityLevel
      : data.leadScore !== undefined
        ? classifyLeadPriority(data.leadScore).enumValue
        : undefined;

  const updated = await prisma.lead.update({
    where: { id },
    data: {
      ...data,
      ...(nextPriority !== undefined ? { priorityLevel: nextPriority } : {}),
      ...(data.email === '' ? { email: null } : {}),
      lastActivityAt: new Date(),
    },
    include: { company: true, campaign: true },
  });

  if (
    updated.optedOut === true ||
    ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'].includes(updated.leadStatus)
  ) {
    const reason = updated.optedOut
      ? 'Lead opted out'
      : `Lead marked ${updated.leadStatus.toLowerCase()}`;
    await prisma.followUp.updateMany({
      where: {
        userId,
        leadId: updated.id,
        status: {
          in: ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'],
        },
      },
      data: {
        status: 'CANCELLED',
        cancelledReason: reason,
        nextRetryAt: null,
      },
    });
  }

  await recordActivity({
    userId,
    action: 'Lead updated',
    description: `Updated lead ${updated.firstName} ${updated.lastName} (${updated.leadStatus}).`,
    entityType: 'Lead',
    entityId: updated.id,
    status: 'INFO',
  });

  return updated;
}

export async function deleteLead(userId, id) {
  const existing = await assertOwnedRecord(prisma.lead, id, userId, 'Lead');
  await prisma.lead.delete({ where: { id } });

  await recordActivity({
    userId,
    action: 'Lead deleted',
    description: `Deleted lead ${existing.firstName} ${existing.lastName}.`,
    entityType: 'Lead',
    entityId: id,
    status: 'WARNING',
  });
}

/**
 * Mark a lead as opted-out / suppressed, cancelling active follow-ups and blocking unsent outreach.
 */
export async function optOutLeadById(userId, id, reason = 'Operator / recipient opt-out') {
  const existing = await assertOwnedRecord(prisma.lead, id, userId, 'Lead');
  const now = new Date();

  const [updatedLead, cancelledFollowUps] = await prisma.$transaction([
    prisma.lead.update({
      where: { id: existing.id },
      data: {
        optedOut: true,
        optedOutAt: now,
        optOutReason: reason || 'Opted out',
        leadStatus: 'SUPPRESSED',
        lastActivityAt: now,
      },
      include: { company: true, campaign: true },
    }),
    prisma.followUp.updateMany({
      where: {
        userId,
        leadId: existing.id,
        status: { in: ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'] },
      },
      data: {
        status: 'CANCELLED',
        cancelledReason: reason || 'Lead opted out / suppressed',
      },
    }),
    prisma.outreachEmail.updateMany({
      where: {
        userId,
        leadId: existing.id,
        status: { in: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'] },
      },
      data: {
        status: 'REJECTED',
        rejectedAt: now,
        rejectionReason: 'Lead opted out / suppressed',
      },
    }),
  ]);

  await recordActivity({
    userId,
    action: 'Lead opted out',
    description: `Suppressed ${updatedLead.firstName} ${updatedLead.lastName} and cancelled ${cancelledFollowUps.count} scheduled follow-up(s).`,
    entityType: 'Lead',
    entityId: updatedLead.id,
    status: 'WARNING',
    agentName: 'Compliance & Suppression Guard',
    metadata: { reason: reason || 'Opted out', cancelledFollowUps: cancelledFollowUps.count },
  });

  return {
    lead: updatedLead,
    cancelledFollowUpsCount: cancelledFollowUps.count,
  };
}
