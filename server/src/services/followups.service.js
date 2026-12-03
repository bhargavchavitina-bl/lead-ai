import { prisma } from '../db/prisma.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';

export async function listFollowUps(userId, query = {}) {
  const { status = 'all', search = '' } = query;

  const where = {
    userId,
    ...(status !== 'all' ? { status } : {}),
    ...(search.trim()
      ? {
          OR: [
            { message: { contains: search.trim(), mode: 'insensitive' } },
            { subject: { contains: search.trim(), mode: 'insensitive' } },
            { lead: { firstName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { lastName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { company: { name: { contains: search.trim(), mode: 'insensitive' } } } },
            { campaign: { name: { contains: search.trim(), mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const items = await prisma.followUp.findMany({
    where,
    include: {
      lead: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          company: { select: { id: true, name: true } },
        },
      },
      campaign: { select: { id: true, name: true } },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  return { items };
}

export async function createFollowUp(userId, data) {
  const lead = await assertOwnedRecord(prisma.lead, data.leadId, userId, 'Lead');
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }

  const created = await prisma.followUp.create({
    data: {
      ...data,
      userId,
      scheduledAt: new Date(data.scheduledAt),
    },
    include: {
      lead: { select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } } },
      campaign: { select: { id: true, name: true } },
    },
  });

  await recordActivity({
    userId,
    action: 'Follow-up scheduled',
    description: `Scheduled follow-up #${created.sequenceNumber} for ${lead.firstName} ${lead.lastName}.`,
    entityType: 'FollowUp',
    entityId: created.id,
    status: 'INFO',
  });

  return created;
}

export async function updateFollowUp(userId, id, data) {
  await assertOwnedRecord(prisma.followUp, id, userId, 'Follow-up');

  const updated = await prisma.followUp.update({
    where: { id },
    data: {
      ...data,
      ...(data.scheduledAt ? { scheduledAt: new Date(data.scheduledAt) } : {}),
    },
    include: {
      lead: { select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } } },
      campaign: { select: { id: true, name: true } },
    },
  });

  await recordActivity({
    userId,
    action: `Follow-up ${updated.status.toLowerCase()}`,
    description: `Updated follow-up #${updated.sequenceNumber} (${updated.status}).`,
    entityType: 'FollowUp',
    entityId: updated.id,
    status: updated.status === 'CANCELLED' ? 'WARNING' : 'INFO',
  });

  return updated;
}

export async function deleteFollowUp(userId, id) {
  await assertOwnedRecord(prisma.followUp, id, userId, 'Follow-up');
  await prisma.followUp.delete({ where: { id } });

  await recordActivity({
    userId,
    action: 'Follow-up deleted',
    description: `Deleted follow-up ${id}.`,
    entityType: 'FollowUp',
    entityId: id,
    status: 'WARNING',
  });
}
