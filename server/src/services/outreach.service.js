import { prisma } from '../db/prisma.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';

export async function listOutreach(userId, query = {}) {
  const { status = 'all', search = '', campaignId = 'all' } = query;

  const where = {
    userId,
    ...(status !== 'all' ? { status } : {}),
    ...(campaignId !== 'all' ? { campaignId } : {}),
    ...(search.trim()
      ? {
          OR: [
            { subject: { contains: search.trim(), mode: 'insensitive' } },
            { recipientEmail: { contains: search.trim(), mode: 'insensitive' } },
            { lead: { firstName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { lastName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { company: { name: { contains: search.trim(), mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const items = await prisma.outreachEmail.findMany({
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
    orderBy: { updatedAt: 'desc' },
  });

  return { items };
}

export async function getOutreachById(userId, id) {
  const item = await prisma.outreachEmail.findFirst({
    where: { id, userId },
    include: {
      lead: { include: { company: true } },
      campaign: true,
    },
  });

  if (!item) {
    await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');
  }
  return item;
}

export async function createOutreach(userId, data) {
  const lead = await assertOwnedRecord(prisma.lead, data.leadId, userId, 'Lead');
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }

  const created = await prisma.outreachEmail.create({
    data: {
      ...data,
      userId,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
    },
    include: {
      lead: { select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } } },
      campaign: { select: { id: true, name: true } },
    },
  });

  await recordActivity({
    userId,
    action: 'Outreach draft created',
    description: `Created outreach draft for ${lead.firstName} ${lead.lastName}.`,
    entityType: 'OutreachEmail',
    entityId: created.id,
    status: 'INFO',
  });

  return created;
}

export async function updateOutreach(userId, id, data) {
  await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');

  const updated = await prisma.outreachEmail.update({
    where: { id },
    data: {
      ...data,
      ...(data.scheduledAt !== undefined
        ? { scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null }
        : {}),
      ...(data.sentAt !== undefined
        ? { sentAt: data.sentAt ? new Date(data.sentAt) : null }
        : {}),
    },
    include: {
      lead: { select: { id: true, firstName: true, lastName: true, company: { select: { name: true } } } },
      campaign: { select: { id: true, name: true } },
    },
  });

  await recordActivity({
    userId,
    action:
      updated.status === 'SCHEDULED'
        ? 'Outreach approved'
        : updated.status === 'DRAFT'
          ? 'Outreach draft saved'
          : `Outreach updated (${updated.status})`,
    description: `Updated outreach "${updated.subject}" to ${updated.status}.`,
    entityType: 'OutreachEmail',
    entityId: updated.id,
    status: updated.status === 'FAILED' ? 'ERROR' : 'SUCCESS',
  });

  return updated;
}
