import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';
import { generateOutreachDraft, sendOutreachById } from './outreach.service.js';

const FOLLOWUP_INCLUDE = {
  lead: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      leadStatus: true,
      optedOut: true,
      company: { select: { id: true, name: true } },
    },
  },
  campaign: { select: { id: true, name: true } },
  outreachEmails: {
    select: { id: true, status: true, deliveryStatus: true, subject: true, approvedAt: true, sentAt: true },
    take: 1,
    orderBy: { createdAt: 'desc' },
  },
  executions: {
    orderBy: { executedAt: 'desc' },
    take: 5,
  },
};

const ACTIVE_FOLLOWUP_STATUSES = ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'];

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
    include: FOLLOWUP_INCLUDE,
    orderBy: { scheduledAt: 'asc' },
  });

  return { items };
}

export async function cancelPendingFollowUpsForLead(userId, leadId, reason = 'Prospect responded') {
  const result = await prisma.followUp.updateMany({
    where: {
      userId,
      leadId,
      status: { in: ACTIVE_FOLLOWUP_STATUSES },
    },
    data: {
      status: 'CANCELLED',
      cancelledReason: reason,
    },
  });
  return result.count;
}

export async function createFollowUp(userId, data) {
  const lead = await assertOwnedRecord(prisma.lead, data.leadId, userId, 'Lead');
  if (lead.optedOut || lead.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot schedule a follow-up for an opted-out or suppressed lead.',
      400,
      'LEAD_OPTED_OUT'
    );
  }
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }
  if (data.status === 'APPROVED' || data.status === 'COMPLETED') {
    throw new AppError(
      'Follow-ups must start as Pending Approval or Scheduled and pass explicit approval before dispatch.',
      400,
      'APPROVAL_REQUIRED'
    );
  }

  const seq = data.sequenceNumber ?? 1;
  const duplicate = await prisma.followUp.findFirst({
    where: {
      userId,
      leadId: lead.id,
      campaignId: data.campaignId || null,
      sequenceNumber: seq,
      status: { not: 'CANCELLED' },
    },
  });
  if (duplicate) {
    throw new AppError(
      `Follow-up #${seq} already exists for this lead${data.campaignId ? ' and campaign' : ''}.`,
      409,
      'DUPLICATE_FOLLOWUP'
    );
  }

  const created = await prisma.followUp.create({
    data: {
      ...data,
      sequenceNumber: seq,
      userId,
      status: data.status || 'PENDING_APPROVAL',
      scheduledAt: new Date(data.scheduledAt),
    },
    include: FOLLOWUP_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'Follow-up scheduled',
    description: `Scheduled follow-up #${created.sequenceNumber} for ${lead.firstName} ${lead.lastName} (${created.status}).`,
    entityType: 'FollowUp',
    entityId: created.id,
    status: 'INFO',
  });

  return created;
}

/**
 * Persistent follow-up scheduler: scans leads with SENT initial outreach and no inbound replies
 * past `intervalDays`, prevents duplicate follow-ups, skips opted-out/disqualified leads,
 * and generates contextual AI follow-up drafts requiring explicit human approval.
 */
export async function scheduleFollowUpsForUnrepliedLeads(
  userId,
  { campaignId = null, intervalDays = 3, limit = 10, generateWithAi = true } = {},
  deps = {}
) {
  const cutoff = new Date(Date.now() - Math.max(0, Number(intervalDays) || 0) * 24 * 60 * 60 * 1000);
  const agentCfg = await prisma.agentConfiguration.findUnique({
    where: { userId },
    select: { maximumFollowUps: true },
  });
  const globalMaxFollowUps = agentCfg?.maximumFollowUps || 3;

  // Query newest sent email first per lead so multi-step intervals measure from the most recent touchpoint
  const sentEmails = await prisma.outreachEmail.findMany({
    where: {
      userId,
      status: 'SENT',
      ...(campaignId ? { campaignId } : {}),
      sentAt: { not: null },
      lead: {
        optedOut: false,
        leadStatus: { notIn: ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'] },
      },
    },
    include: {
      lead: {
        include: {
          company: true,
          followUps: { orderBy: { sequenceNumber: 'desc' } },
          conversations: {
            include: {
              messages: {
                where: { senderType: 'LEAD', isBounce: false },
                select: { id: true, sentAt: true },
              },
            },
          },
        },
      },
      campaign: true,
    },
    orderBy: { sentAt: 'desc' },
    take: Math.min(Number(limit) || 10, 50) * 3,
  });

  const created = [];
  const skipped = [];
  const seenLeadIds = new Set();

  for (const email of sentEmails) {
    if (created.length >= (Number(limit) || 10)) break;
    const lead = email.lead;
    if (!lead || seenLeadIds.has(lead.id)) continue;
    seenLeadIds.add(lead.id);

    // Latest touchpoint must be older than cutoff before queuing next sequence step
    if (email.sentAt && email.sentAt > cutoff) {
      skipped.push({ leadId: lead.id, reason: 'WAITING_FOR_INTERVAL' });
      continue;
    }

    const hasReply = lead.conversations.some((c) => c.messages.length > 0);
    if (hasReply) {
      skipped.push({ leadId: lead.id, reason: 'ALREADY_REPLIED' });
      continue;
    }

    const scopedFollowUps = lead.followUps.filter((f) =>
      (email.campaignId || null) ? f.campaignId === email.campaignId : f.campaignId === null
    );
    const activeExisting = scopedFollowUps.find((f) => ACTIVE_FOLLOWUP_STATUSES.includes(f.status));
    if (activeExisting) {
      skipped.push({ leadId: lead.id, reason: 'ACTIVE_FOLLOWUP_EXISTS' });
      continue;
    }

    const completedCount = scopedFollowUps.filter((f) => f.status === 'COMPLETED').length;
    const maxAllowed = email.campaign?.followUpCount ?? globalMaxFollowUps;
    if (completedCount >= maxAllowed) {
      skipped.push({ leadId: lead.id, reason: 'MAX_FOLLOWUPS_REACHED' });
      continue;
    }

    const nextSequence =
      (scopedFollowUps.reduce((m, f) => Math.max(m, f.sequenceNumber), 0) || 0) + 1;
    const scheduledAt = new Date(Date.now() + Math.max(1, Number(intervalDays) || 3) * 24 * 60 * 60 * 1000);

    let subject = `Re: ${email.subject}`;
    let message = `Hi ${lead.firstName}, following up briefly on my earlier note regarding ${lead.company?.name || 'your team'}. If exploring workflow automation isn't a priority right now, please let me know and I won't follow up again.`;
    let outreachEmailId = null;

    const followUp = await prisma.followUp.create({
      data: {
        userId,
        leadId: lead.id,
        campaignId: email.campaignId || null,
        sequenceNumber: nextSequence,
        intervalDays: Math.max(0, Number(intervalDays) || 3),
        scheduledAt,
        status: 'PENDING_APPROVAL',
        subject,
        message,
        aiGenerated: Boolean(generateWithAi),
      },
    });

    if (generateWithAi && lead.email) {
      const draft = await generateOutreachDraft(
        userId,
        {
          leadId: lead.id,
          campaignId: email.campaignId || null,
          emailType: 'FOLLOW_UP',
          followUpNumber: nextSequence,
          followUpId: followUp.id,
          tone: email.campaign?.emailTone,
        },
        deps
      );
      outreachEmailId = draft.id;
      subject = draft.subject;
      message = draft.body;
      await prisma.followUp.update({
        where: { id: followUp.id },
        data: { subject, message },
      });
    }

    const hydrated = await prisma.followUp.findUnique({
      where: { id: followUp.id },
      include: FOLLOWUP_INCLUDE,
    });
    created.push({ followUp: hydrated, outreachEmailId });
  }

  await recordActivity({
    userId,
    action: 'Follow-up scan completed',
    description: `Generated ${created.length} follow-up draft(s) awaiting human approval (${skipped.length} skipped).`,
    entityType: 'FollowUp',
    status: 'INFO',
    agentName: 'Follow-up Engine',
  });

  return {
    scheduled: created.map((c) => c.followUp),
    skipped,
  };
}

export async function approveFollowUp(userId, userName, id, payload = {}) {
  const existing = await prisma.followUp.findFirst({
    where: { id, userId },
    include: {
      lead: {
        include: {
          conversations: {
            include: {
              messages: { where: { senderType: 'LEAD', isBounce: false }, select: { id: true } },
            },
          },
        },
      },
      outreachEmails: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  if (!existing) {
    await assertOwnedRecord(prisma.followUp, id, userId, 'Follow-up');
  }
  if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
    throw new AppError(
      `Cannot approve a ${existing.status.toLowerCase()} follow-up.`,
      409,
      'INVALID_FOLLOWUP_STATUS'
    );
  }
  if (existing.lead?.optedOut || existing.lead?.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot approve follow-up for an opted-out or suppressed lead.',
      400,
      'LEAD_OPTED_OUT'
    );
  }
  if (existing.lead?.conversations?.some((c) => c.messages.length > 0)) {
    throw new AppError(
      'Lead has already replied — follow-up should be cancelled rather than sent.',
      409,
      'LEAD_ALREADY_REPLIED'
    );
  }

  const now = new Date();
  const nextSubject = payload.subject ?? existing.subject ?? 'Following up on our note';
  const nextMessage = payload.message ?? existing.message;
  const nextScheduledAt = payload.scheduledAt ? new Date(payload.scheduledAt) : existing.scheduledAt;

  const linkedEmail = existing.outreachEmails?.[0];
  const ops = [
    prisma.followUp.update({
      where: { id: existing.id },
      data: {
        subject: nextSubject,
        message: nextMessage,
        scheduledAt: nextScheduledAt,
        status: 'APPROVED',
        approvedById: userId,
        approvedAt: now,
      },
      include: FOLLOWUP_INCLUDE,
    }),
  ];

  if (linkedEmail && linkedEmail.status !== 'SENT') {
    ops.push(
      prisma.outreachEmail.update({
        where: { id: linkedEmail.id },
        data: {
          subject: nextSubject,
          body: nextMessage,
          scheduledAt: nextScheduledAt,
          status: 'APPROVED',
          approvedById: userId,
          approvedByName: userName || 'Operator',
          approvedAt: now,
        },
      })
    );
  } else if (!linkedEmail && existing.lead?.email) {
    ops.push(
      prisma.outreachEmail.create({
        data: {
          userId,
          leadId: existing.leadId,
          campaignId: existing.campaignId,
          followUpId: existing.id,
          emailType: 'FOLLOW_UP',
          subject: nextSubject,
          body: nextMessage,
          recipientEmail: existing.lead.email,
          scheduledAt: nextScheduledAt,
          status: 'APPROVED',
          approvedById: userId,
          approvedByName: userName || 'Operator',
          approvedAt: now,
        },
      })
    );
  }

  const [updated] = await prisma.$transaction(ops);

  await recordActivity({
    userId,
    action: 'Follow-up approved',
    description: `Approved follow-up #${updated.sequenceNumber} for dispatch.`,
    entityType: 'FollowUp',
    entityId: updated.id,
    status: 'SUCCESS',
  });

  return prisma.followUp.findUnique({ where: { id: existing.id }, include: FOLLOWUP_INCLUDE });
}

export async function sendApprovedFollowUp(userId, id, deps = {}) {
  const followUp = await prisma.followUp.findFirst({
    where: { id, userId },
    include: {
      lead: {
        include: {
          conversations: {
            include: {
              messages: { where: { senderType: 'LEAD', isBounce: false }, select: { id: true } },
            },
          },
        },
      },
      outreachEmails: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });
  if (!followUp) {
    await assertOwnedRecord(prisma.followUp, id, userId, 'Follow-up');
  }
  if (followUp.status !== 'APPROVED' || !followUp.approvedAt) {
    throw new AppError(
      'Follow-up must be explicitly approved before sending.',
      403,
      'APPROVAL_REQUIRED'
    );
  }
  if (
    followUp.lead?.optedOut ||
    ['SUPPRESSED', 'UNQUALIFIED', 'CLOSED'].includes(followUp.lead?.leadStatus)
  ) {
    await cancelPendingFollowUpsForLead(
      userId,
      followUp.leadId,
      followUp.lead?.optedOut
        ? 'Lead opted out'
        : `Lead marked ${followUp.lead.leadStatus.toLowerCase()}`
    );
    throw new AppError('Lead is ineligible or opted out; follow-up cancelled.', 400, 'LEAD_OPTED_OUT');
  }
  if (followUp.lead?.conversations?.some((c) => c.messages.length > 0)) {
    await cancelPendingFollowUpsForLead(userId, followUp.leadId, 'Prospect already replied');
    throw new AppError('Prospect has replied; follow-up cancelled.', 409, 'LEAD_ALREADY_REPLIED');
  }

  const linkedEmail = followUp.outreachEmails?.[0];
  if (!linkedEmail) {
    throw new AppError(
      'No approved OutreachEmail record is linked to this follow-up (check recipient email).',
      400,
      'MISSING_FOLLOWUP_EMAIL'
    );
  }

  const attemptNumber = (followUp.attemptCount || 0) + 1;
  const sentEmail = await sendOutreachById(userId, linkedEmail.id, deps);

  await prisma.$transaction([
    prisma.followUp.update({
      where: { id: followUp.id },
      data: {
        attemptCount: attemptNumber,
        lastAttemptAt: new Date(),
        nextRetryAt: null,
        lastError: null,
      },
    }),
    prisma.followUpExecution.create({
      data: {
        userId,
        followUpId: followUp.id,
        outreachEmailId: sentEmail.id,
        status: 'SENT',
        attemptNumber,
        metadata: {
          gmailThreadId: sentEmail.gmailThreadId || null,
          gmailMessageId: sentEmail.gmailMessageId || null,
        },
      },
    }),
  ]);

  const updatedFollowUp = await prisma.followUp.findUnique({
    where: { id: followUp.id },
    include: FOLLOWUP_INCLUDE,
  });

  return { followUp: updatedFollowUp, outreachEmail: sentEmail };
}

/**
 * Persistent DB sweep for due follow-ups: NEVER sends unapproved drafts.
 * Dispatches ONLY follow-ups with explicit status='APPROVED', scheduledAt <= now,
 * and respecting persisted exponential-backoff nextRetryAt and maxAttempts limits.
 */
export async function processDueApprovedFollowUps(userId, deps = {}) {
  const now = new Date();
  const candidates = await prisma.followUp.findMany({
    where: {
      userId,
      status: 'APPROVED',
      approvedAt: { not: null },
      scheduledAt: { lte: now },
      OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
    },
    orderBy: { scheduledAt: 'asc' },
    take: 15,
  });

  const due = candidates.filter((item) => (item.attemptCount || 0) < (item.maxAttempts || 3));
  const baseRetryDelayMs = Number.isFinite(deps.retryBaseDelayMs)
    ? deps.retryBaseDelayMs
    : 5 * 60 * 1000;

  const sent = [];
  const retried = [];
  const failed = [];
  const errors = [];

  for (const item of due) {
    try {
      const res = await sendApprovedFollowUp(userId, item.id, deps);
      sent.push(res.followUp.id);
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : 'Follow-up dispatch failed';
      const errCode = err instanceof AppError ? err.code : 'DISPATCH_ERROR';
      const nextAttempt = (item.attemptCount || 0) + 1;
      const maxAttempts = item.maxAttempts || 3;

      if (errCode === 'LEAD_OPTED_OUT' || errCode === 'LEAD_ALREADY_REPLIED') {
        await prisma.followUpExecution.create({
          data: {
            userId,
            followUpId: item.id,
            status: 'CANCELLED',
            attemptNumber: nextAttempt,
            errorCode: errCode,
            errorMessage: errMessage,
          },
        });
        errors.push({ id: item.id, code: errCode, error: errMessage });
        continue;
      }

      const exhausted = nextAttempt >= maxAttempts;
      const backoffMs = Math.max(0, baseRetryDelayMs) * 2 ** (nextAttempt - 1);
      const nextRetryAt = exhausted ? null : new Date(Date.now() + backoffMs);

      await prisma.$transaction([
        prisma.followUp.update({
          where: { id: item.id },
          data: {
            attemptCount: nextAttempt,
            lastAttemptAt: new Date(),
            lastError: errMessage,
            nextRetryAt,
          },
        }),
        prisma.followUpExecution.create({
          data: {
            userId,
            followUpId: item.id,
            status: exhausted ? 'FAILED' : 'RETRY_SCHEDULED',
            attemptNumber: nextAttempt,
            errorCode: errCode,
            errorMessage: errMessage,
            metadata: {
              nextRetryAt: nextRetryAt ? nextRetryAt.toISOString() : null,
              maxAttempts,
            },
          },
        }),
      ]);

      logger.error('Follow-up dispatch attempt failed', {
        userId,
        followUpId: item.id,
        attemptNumber: nextAttempt,
        maxAttempts,
        errorCode: errCode,
        errorMessage: errMessage,
        nextRetryAt: nextRetryAt ? nextRetryAt.toISOString() : null,
      });

      await recordActivity({
        userId,
        action: exhausted ? 'Follow-up delivery failed' : 'Follow-up retry scheduled',
        description: exhausted
          ? `Follow-up ${item.id} reached max retry attempts (${nextAttempt}/${maxAttempts}): ${errMessage}`
          : `Follow-up ${item.id} failed attempt ${nextAttempt}/${maxAttempts} (${errMessage}); next retry at ${nextRetryAt.toISOString()}.`,
        entityType: 'FollowUp',
        entityId: item.id,
        status: 'ERROR',
        agentName: 'Follow-up Dispatch',
      });

      if (exhausted) {
        failed.push(item.id);
      } else {
        retried.push(item.id);
      }
      errors.push({
        id: item.id,
        code: errCode,
        error: errMessage,
        attemptNumber: nextAttempt,
        nextRetryAt: nextRetryAt ? nextRetryAt.toISOString() : null,
      });
    }
  }

  return { processed: due.length, sent, retried, failed, errors };
}

export async function listFollowUpExecutions(userId, query = {}) {
  const { followUpId, limit = 25 } = query;
  if (followUpId) {
    await assertOwnedRecord(prisma.followUp, followUpId, userId, 'Follow-up');
  }

  const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const items = await prisma.followUpExecution.findMany({
    where: {
      userId,
      ...(followUpId ? { followUpId } : {}),
    },
    include: {
      followUp: {
        select: {
          id: true,
          sequenceNumber: true,
          status: true,
          subject: true,
          lead: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              company: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { executedAt: 'desc' },
    take: parsedLimit,
  });

  return { items };
}

/**
 * Promote UPCOMING / SCHEDULED follow-ups whose scheduledAt falls within today (UTC) to DUE_TODAY.
 */
export async function refreshDueTodayStatuses(userId) {
  const endOfToday = new Date();
  endOfToday.setUTCHours(23, 59, 59, 999);

  const result = await prisma.followUp.updateMany({
    where: {
      userId,
      status: { in: ['UPCOMING', 'SCHEDULED'] },
      scheduledAt: { lte: endOfToday },
    },
    data: { status: 'DUE_TODAY' },
  });

  return result.count;
}

export async function updateFollowUp(userId, id, data) {
  const existing = await assertOwnedRecord(prisma.followUp, id, userId, 'Follow-up');
  if (existing.status === 'COMPLETED') {
    throw new AppError('Completed follow-ups cannot be modified.', 409, 'ALREADY_SENT');
  }
  if (data.status === 'APPROVED') {
    throw new AppError('Use the explicit approve endpoint to approve follow-ups.', 400, 'USE_APPROVE_ENDPOINT');
  }

  const updated = await prisma.followUp.update({
    where: { id },
    data: {
      ...data,
      ...(data.scheduledAt ? { scheduledAt: new Date(data.scheduledAt) } : {}),
    },
    include: FOLLOWUP_INCLUDE,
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
