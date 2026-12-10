import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';
import { generatePersonalizedEmailWithGemini } from './ai/gemini.service.js';
import { getGmailConnectionStatus, sendGmailEmail } from './gmail/gmail.service.js';
import { getOrCreateDefaultIcp } from './research/icp.service.js';

const OUTREACH_INCLUDE = {
  lead: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      jobTitle: true,
      leadScore: true,
      leadStatus: true,
      priorityLevel: true,
      optedOut: true,
      company: { select: { id: true, name: true, industry: true } },
    },
  },
  campaign: { select: { id: true, name: true, status: true } },
  followUp: { select: { id: true, sequenceNumber: true, scheduledAt: true, status: true } },
};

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
    include: OUTREACH_INCLUDE,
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
      followUp: true,
    },
  });

  if (!item) {
    await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');
  }
  return item;
}

export async function createOutreach(userId, data) {
  const lead = await assertOwnedRecord(prisma.lead, data.leadId, userId, 'Lead');
  if (lead.optedOut || lead.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot create outreach for an opted-out or suppressed lead.',
      400,
      'LEAD_OPTED_OUT'
    );
  }
  if (data.campaignId) {
    await assertOwnedRecord(prisma.campaign, data.campaignId, userId, 'Campaign');
  }
  if (data.status === 'SENT' || data.status === 'APPROVED') {
    throw new AppError(
      'New outreach must start as Draft or Pending Approval and pass explicit approval.',
      400,
      'APPROVAL_REQUIRED'
    );
  }

  const created = await prisma.outreachEmail.create({
    data: {
      ...data,
      userId,
      status: data.status || 'DRAFT',
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
    },
    include: OUTREACH_INCLUDE,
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

/**
 * Generate a personalized AI outreach email via Gemini grounded strictly in verified research and qualification records.
 */
export async function generateOutreachDraft(userId, payload, deps = {}) {
  const {
    leadId,
    campaignId = null,
    emailType = 'INITIAL',
    followUpNumber = 1,
    tone,
    customInstructions,
    followUpId = null,
  } = payload;

  const lead = await prisma.lead.findFirst({
    where: { id: leadId, userId },
    include: { company: true },
  });
  if (!lead) {
    await assertOwnedRecord(prisma.lead, leadId, userId, 'Lead');
  }
  if (lead.optedOut || lead.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot generate outreach for a lead that has opted out or been suppressed.',
      400,
      'LEAD_OPTED_OUT'
    );
  }
  if (!lead.email) {
    throw new AppError(
      'Lead has no verified recipient email address. Add an email on the Lead record before generating outreach.',
      400,
      'MISSING_RECIPIENT_EMAIL'
    );
  }

  const [
    user,
    campaign,
    icpProfile,
    latestReport,
    latestQualification,
    previousEmails,
    conversations,
  ] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    campaignId ? assertOwnedRecord(prisma.campaign, campaignId, userId, 'Campaign') : null,
    getOrCreateDefaultIcp(userId),
    lead.companyId
      ? prisma.researchReport.findFirst({
          where: {
            userId,
            status: 'COMPLETED',
            OR: [{ leadId: lead.id }, { companyId: lead.companyId }],
          },
          orderBy: { createdAt: 'desc' },
        })
      : prisma.researchReport.findFirst({
          where: { userId, leadId: lead.id, status: 'COMPLETED' },
          orderBy: { createdAt: 'desc' },
        }),
    prisma.leadQualification.findFirst({
      where: { userId, leadId: lead.id },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.outreachEmail.findMany({
      where: { userId, leadId: lead.id },
      orderBy: { createdAt: 'asc' },
      take: 5,
    }),
    prisma.conversation.findMany({
      where: { userId, leadId: lead.id },
      include: {
        messages: {
          orderBy: { sentAt: 'asc' },
          take: 10,
        },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 3,
    }),
  ]);

  const conversationMessages = conversations
    .flatMap((conv) =>
      (conv.messages || []).map((msg) => ({
        conversationSubject: conv.subject,
        classification: conv.classification,
        objectionTopic: conv.objectionTopic,
        senderType: msg.senderType,
        senderName: msg.senderName,
        subject: msg.subject,
        body: msg.body,
        isBounce: msg.isBounce,
        sentAt: msg.sentAt,
      }))
    )
    .sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt))
    .slice(-10);

  const generatorFn = deps.generateFn || generatePersonalizedEmailWithGemini;
  const { modelUsed, draft } = await generatorFn(
    {
      lead,
      company: lead.company,
      latestReport,
      latestQualification,
      campaign,
      icpProfile,
      senderName: user?.name || 'Account Team',
      emailType,
      followUpNumber,
      previousEmails,
      conversationMessages,
      tone,
      customInstructions,
    },
    deps.geminiDeps
  );

  const created = await prisma.outreachEmail.create({
    data: {
      userId,
      leadId: lead.id,
      campaignId: campaign?.id || lead.campaignId || null,
      followUpId,
      emailType,
      subject: draft.subject,
      body: draft.body,
      recipientEmail: lead.email,
      status: 'PENDING_APPROVAL',
      deliveryStatus: 'PENDING',
      aiGenerated: true,
      verifiedFactsUsed: draft.verifiedFactsUsed,
      assumptionsUsed: draft.assumptionsUsed,
      modelUsed,
    },
    include: OUTREACH_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'AI email draft generated',
    description: `Generated personalized ${emailType.toLowerCase()} email draft for ${lead.firstName} ${lead.lastName} (${created.subject}).`,
    entityType: 'OutreachEmail',
    entityId: created.id,
    status: 'SUCCESS',
    agentName: 'Sales Outreach Generator',
    metadata: {
      modelUsed,
      emailType,
      factsCount: draft.verifiedFactsUsed?.length || 0,
    },
  });

  return created;
}

export async function updateOutreach(userId, id, data) {
  const existing = await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');

  if (existing.status === 'SENT' || existing.status === 'BOUNCED') {
    throw new AppError(
      'Sent or bounced emails cannot be edited.',
      409,
      'ALREADY_SENT'
    );
  }
  if (data.status === 'SENT' || data.status === 'BOUNCED') {
    throw new AppError(
      'Emails must be dispatched through the approved Gmail sending endpoint.',
      400,
      'USE_SEND_ENDPOINT'
    );
  }
  if (data.status === 'APPROVED') {
    throw new AppError(
      'Use the explicit approve endpoint to approve outreach emails.',
      400,
      'USE_APPROVE_ENDPOINT'
    );
  }

  const contentModified =
    (data.subject !== undefined && data.subject !== existing.subject) ||
    (data.body !== undefined && data.body !== existing.body) ||
    (data.recipientEmail !== undefined && data.recipientEmail !== existing.recipientEmail);

  // Any edit to already-approved copy invalidates approval until re-approved
  const nextStatus =
    contentModified && (existing.status === 'APPROVED' || existing.status === 'SCHEDULED')
      ? data.status || 'PENDING_APPROVAL'
      : data.status || existing.status;

  const updated = await prisma.outreachEmail.update({
    where: { id },
    data: {
      ...data,
      status: nextStatus,
      ...(contentModified
        ? { approvedById: null, approvedByName: null, approvedAt: null }
        : {}),
      ...(data.scheduledAt !== undefined
        ? { scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null }
        : {}),
    },
    include: OUTREACH_INCLUDE,
  });

  await recordActivity({
    userId,
    action: nextStatus === 'PENDING_APPROVAL' ? 'Outreach updated (awaiting approval)' : 'Outreach draft saved',
    description: `Updated outreach "${updated.subject}" (${updated.status}).`,
    entityType: 'OutreachEmail',
    entityId: updated.id,
    status: 'INFO',
  });

  return updated;
}

export async function approveOutreach(userId, userName, id, payload = {}) {
  const existing = await prisma.outreachEmail.findFirst({
    where: { id, userId },
    include: { lead: true },
  });
  if (!existing) {
    await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');
  }
  if (existing.status === 'SENT' || existing.status === 'BOUNCED') {
    throw new AppError('This email has already been sent.', 409, 'ALREADY_SENT');
  }
  if (existing.lead?.optedOut || existing.lead?.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot approve outreach for an opted-out or suppressed lead.',
      400,
      'LEAD_OPTED_OUT'
    );
  }

  const updated = await prisma.outreachEmail.update({
    where: { id },
    data: {
      ...(payload.subject ? { subject: payload.subject } : {}),
      ...(payload.body ? { body: payload.body } : {}),
      ...(payload.recipientEmail ? { recipientEmail: payload.recipientEmail } : {}),
      ...(payload.scheduledAt !== undefined
        ? { scheduledAt: payload.scheduledAt ? new Date(payload.scheduledAt) : null }
        : {}),
      status: 'APPROVED',
      approvedById: userId,
      approvedByName: userName || 'Operator',
      approvedAt: new Date(),
      rejectedAt: null,
      rejectionReason: null,
    },
    include: OUTREACH_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'Outreach approved',
    description: `Approved outreach "${updated.subject}" by ${updated.approvedByName}.`,
    entityType: 'OutreachEmail',
    entityId: updated.id,
    status: 'SUCCESS',
  });

  return updated;
}

export async function rejectOutreach(userId, id, { reason = null } = {}) {
  const existing = await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');
  if (existing.status === 'SENT' || existing.status === 'BOUNCED') {
    throw new AppError('Cannot reject an email that was already sent.', 409, 'ALREADY_SENT');
  }

  const updated = await prisma.outreachEmail.update({
    where: { id },
    data: {
      status: 'REJECTED',
      rejectedAt: new Date(),
      rejectionReason: reason || null,
      approvedById: null,
      approvedByName: null,
      approvedAt: null,
    },
    include: OUTREACH_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'Outreach rejected',
    description: `Rejected outreach "${updated.subject}"${reason ? `: ${reason}` : '.'}`,
    entityType: 'OutreachEmail',
    entityId: updated.id,
    status: 'WARNING',
  });

  return updated;
}

async function checkDailySendCap(userId, campaignId) {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [sentToday, agentCfg, campaign] = await Promise.all([
    prisma.outreachEmail.count({
      where: {
        userId,
        status: { in: ['SENT', 'BOUNCED'] },
        sentAt: { gte: startOfDay },
      },
    }),
    prisma.agentConfiguration.findUnique({ where: { userId }, select: { dailyEmailLimit: true } }),
    campaignId
      ? prisma.campaign.findFirst({ where: { id: campaignId, userId }, select: { dailyEmailLimit: true } })
      : null,
  ]);

  const effectiveLimit = campaign?.dailyEmailLimit || agentCfg?.dailyEmailLimit || 25;
  if (sentToday >= effectiveLimit) {
    throw new AppError(
      `Daily outreach limit reached (${sentToday}/${effectiveLimit} emails sent today).`,
      429,
      'DAILY_LIMIT_REACHED'
    );
  }
}

/**
 * Dispatch an explicitly approved email via the user's connected Gmail account with duplicate-send guards.
 */
export async function sendOutreachById(userId, id, deps = {}) {
  const existing = await prisma.outreachEmail.findFirst({
    where: { id, userId },
    include: { lead: true, campaign: true },
  });

  if (!existing) {
    await assertOwnedRecord(prisma.outreachEmail, id, userId, 'Outreach email');
  }

  if (existing.status === 'SENT' || existing.status === 'BOUNCED' || existing.gmailMessageId) {
    throw new AppError(
      'Duplicate send blocked: this outreach email has already been sent.',
      409,
      'DUPLICATE_SEND'
    );
  }

  const hasValidApproval =
    Boolean(existing.approvedAt) && (existing.status === 'APPROVED' || existing.status === 'FAILED');
  if (!hasValidApproval) {
    throw new AppError(
      'Explicit human approval is required before sending this email.',
      403,
      'APPROVAL_REQUIRED'
    );
  }

  if (existing.lead?.optedOut || existing.lead?.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Send blocked: recipient lead has opted out / is suppressed.',
      400,
      'LEAD_OPTED_OUT'
    );
  }

  await checkDailySendCap(userId, existing.campaignId);

  const idempotencyKey = existing.idempotencyKey || `outreach:${existing.id}`;

  // Look for an existing Gmail thread for the same lead + campaign so follow-ups thread cleanly
  const priorThreadEmail = existing.gmailThreadId
    ? existing
    : await prisma.outreachEmail.findFirst({
        where: {
          userId,
          leadId: existing.leadId,
          gmailThreadId: { not: null },
        },
        orderBy: { sentAt: 'desc' },
        select: { gmailThreadId: true },
      });

  // Record idempotency key before invoking external API
  await prisma.outreachEmail.update({
    where: { id: existing.id },
    data: {
      idempotencyKey,
      sendAttempts: { increment: 1 },
      errorMessage: null,
    },
  });

  const gmailStatus = deps.sendFn
    ? { connected: true }
    : await getGmailConnectionStatus(userId, {
        autoRefresh: true,
        ...(deps.gmailDeps || {}),
      });
  if (!gmailStatus.connected && !deps.sendFn) {
    throw new AppError(
      gmailStatus.lastError ||
        `Gmail ${gmailStatus.statusLabel || 'is not connected'}. Connect Gmail in Settings before sending.`,
      gmailStatus.status === 'RECONNECTION_REQUIRED' || gmailStatus.status === 'EXPIRED' ? 401 : 400,
      gmailStatus.status === 'RECONNECTION_REQUIRED'
        ? 'GMAIL_RECONNECTION_REQUIRED'
        : gmailStatus.status === 'EXPIRED'
          ? 'GMAIL_AUTH_EXPIRED'
          : 'GMAIL_NOT_CONNECTED'
    );
  }

  const senderFn = deps.sendFn || sendGmailEmail;

  try {
    const sentResult = await senderFn(
      userId,
      {
        to: existing.recipientEmail,
        subject: existing.subject,
        body: existing.body,
        threadId: priorThreadEmail?.gmailThreadId || null,
      },
      deps.gmailDeps
    );

    const updated = await prisma.outreachEmail.update({
      where: { id: existing.id },
      data: {
        status: 'SENT',
        deliveryStatus: 'SENT',
        sentAt: sentResult.sentAt || new Date(),
        gmailMessageId: sentResult.gmailMessageId,
        gmailThreadId: sentResult.gmailThreadId,
        errorMessage: null,
      },
      include: OUTREACH_INCLUDE,
    });

    if (
      existing.lead &&
      ['NEW', 'RESEARCHING', 'QUALIFIED'].includes(existing.lead.leadStatus)
    ) {
      await prisma.lead.update({
        where: { id: existing.lead.id },
        data: { leadStatus: 'CONTACTED', lastActivityAt: new Date() },
      });
    }

    if (existing.followUpId) {
      await prisma.followUp.update({
        where: { id: existing.followUpId },
        data: { status: 'COMPLETED', sentAt: updated.sentAt },
      });
    }

    await recordActivity({
      userId,
      action: 'Email sent via Gmail',
      description: `Sent "${updated.subject}" to ${updated.recipientEmail}.`,
      entityType: 'OutreachEmail',
      entityId: updated.id,
      status: 'SUCCESS',
      agentName: 'Gmail Dispatch',
      metadata: {
        gmailMessageId: updated.gmailMessageId,
        gmailThreadId: updated.gmailThreadId,
      },
    });

    return updated;
  } catch (err) {
    await prisma.outreachEmail.updateMany({
      where: {
        id: existing.id,
        status: { notIn: ['SENT', 'BOUNCED'] },
      },
      data: {
        status: 'FAILED',
        deliveryStatus: 'FAILED',
        errorMessage: err instanceof Error ? err.message : 'Gmail send failed.',
      },
    });

    await recordActivity({
      userId,
      action: 'Email send failed',
      description: `Failed to send "${existing.subject}": ${err instanceof Error ? err.message : 'Unknown error'}`,
      entityType: 'OutreachEmail',
      entityId: existing.id,
      status: 'ERROR',
      agentName: 'Gmail Dispatch',
    });

    throw err;
  }
}
