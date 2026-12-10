import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/AppError.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';
import { classifyInboundReplyWithGemini } from './ai/gemini.service.js';
import { cancelPendingFollowUpsForLead } from './followups.service.js';
import {
  fetchGmailThreadReplies,
  getGmailConnectionStatus,
} from './gmail/gmail.service.js';
import { optOutLeadById } from './leads.service.js';

const CONVERSATION_INCLUDE = {
  lead: { include: { company: true } },
  campaign: { select: { id: true, name: true } },
  messages: { orderBy: { sentAt: 'asc' } },
};

const INTERESTED_SET = new Set(['INTERESTED', 'MEETING_REQUEST', 'PRICING_INQUIRY']);

export async function listConversations(userId, query = {}) {
  const { search = '', status = 'all', classification = 'all', unread = 'all' } = query;

  const where = {
    userId,
    ...(status !== 'all' ? { status } : {}),
    ...(classification !== 'all' ? { classification } : {}),
    ...(unread === 'true' ? { unread: true } : unread === 'false' ? { unread: false } : {}),
    ...(search.trim()
      ? {
          OR: [
            { subject: { contains: search.trim(), mode: 'insensitive' } },
            { lead: { firstName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { lastName: { contains: search.trim(), mode: 'insensitive' } } },
            { lead: { company: { name: { contains: search.trim(), mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const items = await prisma.conversation.findMany({
    where,
    include: CONVERSATION_INCLUDE,
    orderBy: { lastMessageAt: 'desc' },
  });

  return { items };
}

export async function getConversationById(userId, id) {
  const conv = await prisma.conversation.findFirst({
    where: { id, userId },
    include: {
      lead: { include: { company: true } },
      campaign: true,
      messages: { orderBy: { sentAt: 'asc' } },
    },
  });

  if (!conv) {
    await assertOwnedRecord(prisma.conversation, id, userId, 'Conversation');
  }
  return conv;
}

export async function getConversationMessages(userId, id) {
  await assertOwnedRecord(prisma.conversation, id, userId, 'Conversation');
  const messages = await prisma.conversationMessage.findMany({
    where: { conversationId: id },
    orderBy: { sentAt: 'asc' },
  });
  return { items: messages };
}

export async function updateConversation(userId, id, data) {
  await assertOwnedRecord(prisma.conversation, id, userId, 'Conversation');
  return prisma.conversation.update({
    where: { id },
    data,
    include: CONVERSATION_INCLUDE,
  });
}

export async function addConversationMessage(userId, senderName, id, { body, subject }) {
  const conv = await assertOwnedRecord(prisma.conversation, id, userId, 'Conversation');

  const message = await prisma.$transaction(async (tx) => {
    const createdMsg = await tx.conversationMessage.create({
      data: {
        conversationId: conv.id,
        senderType: 'USER',
        senderName,
        subject: subject || conv.subject,
        body,
      },
    });

    await tx.conversation.update({
      where: { id: conv.id },
      data: { unread: false, lastMessageAt: new Date() },
    });

    return createdMsg;
  });

  await recordActivity({
    userId,
    action: 'Reply draft logged',
    description: `Saved human message in conversation "${conv.subject}".`,
    entityType: 'Conversation',
    entityId: conv.id,
    status: 'INFO',
  });

  return message;
}

function extractEmailAddress(raw) {
  if (!raw) return '';
  const angle = raw.match(/<([^>]+)>/);
  return (angle ? angle[1] : raw).trim().toLowerCase();
}

async function resolveConversationTarget(userId, payload) {
  if (payload.conversationId) {
    const conv = await prisma.conversation.findFirst({
      where: { id: payload.conversationId, userId },
      include: { lead: { include: { company: true } } },
    });
    if (!conv) await assertOwnedRecord(prisma.conversation, payload.conversationId, userId, 'Conversation');
    return { conversation: conv, lead: conv.lead };
  }

  if (payload.gmailThreadId) {
    const convByThread = await prisma.conversation.findFirst({
      where: { userId, gmailThreadId: payload.gmailThreadId },
      include: { lead: { include: { company: true } } },
    });
    if (convByThread) {
      return { conversation: convByThread, lead: convByThread.lead };
    }

    const emailByThread = await prisma.outreachEmail.findFirst({
      where: { userId, gmailThreadId: payload.gmailThreadId },
      include: { lead: { include: { company: true } } },
      orderBy: { sentAt: 'desc' },
    });
    if (emailByThread?.lead) {
      return { conversation: null, lead: emailByThread.lead, campaignId: emailByThread.campaignId };
    }
  }

  if (payload.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: payload.leadId, userId },
      include: { company: true },
    });
    if (!lead) await assertOwnedRecord(prisma.lead, payload.leadId, userId, 'Lead');
    return { conversation: null, lead };
  }

  const parsedEmail = extractEmailAddress(payload.fromEmail);
  if (parsedEmail) {
    const lead = await prisma.lead.findFirst({
      where: { userId, email: { equals: parsedEmail, mode: 'insensitive' } },
      include: { company: true },
    });
    if (lead) return { conversation: null, lead };
  }

  throw new AppError(
    'Unable to match inbound reply to a workspace Lead or Conversation.',
    404,
    'LEAD_NOT_FOUND'
  );
}

/**
 * Ingest an inbound prospect reply (from Gmail sync or API), classify intent via Gemini,
 * cancel scheduled follow-ups, handle opt-out / Not Interested / bounces, and never auto-send replies.
 */
export async function ingestAndClassifyReply(userId, payload, deps = {}) {
  if (payload.gmailMessageId) {
    const existingMsg = await prisma.conversationMessage.findUnique({
      where: { gmailMessageId: payload.gmailMessageId },
      include: { conversation: { include: CONVERSATION_INCLUDE } },
    });
    if (existingMsg && existingMsg.conversation.userId === userId) {
      return {
        conversation: existingMsg.conversation,
        message: existingMsg,
        duplicate: true,
      };
    }
  }

  const target = await resolveConversationTarget(userId, payload);
  const lead = target.lead;
  const effectiveCampaignId = payload.campaignId ?? target.campaignId ?? lead.campaignId ?? null;

  let conversation =
    target.conversation ||
    (await prisma.conversation.findFirst({
      where: {
        userId,
        leadId: lead.id,
        ...(payload.gmailThreadId ? { gmailThreadId: payload.gmailThreadId } : {}),
      },
      include: { lead: { include: { company: true } }, messages: true },
      orderBy: { lastMessageAt: 'desc' },
    }));

  if (!conversation) {
    conversation = await prisma.conversation.create({
      data: {
        userId,
        leadId: lead.id,
        campaignId: effectiveCampaignId,
        gmailThreadId: payload.gmailThreadId || null,
        subject: payload.subject,
        classification: 'UNCLEAR',
        status: 'OPEN',
        unread: true,
      },
      include: { lead: { include: { company: true } }, messages: true },
    });
  }

  const senderLabel =
    payload.senderName || `${lead.firstName} ${lead.lastName}`.trim() || payload.fromEmail || 'Lead';

  const inboundMsg = await prisma.conversationMessage.create({
    data: {
      conversationId: conversation.id,
      gmailMessageId: payload.gmailMessageId || null,
      senderType: 'LEAD',
      senderName: senderLabel,
      subject: payload.subject,
      body: payload.body,
      isBounce: Boolean(payload.isBounce),
      sentAt: payload.sentAt ? new Date(payload.sentAt) : new Date(),
    },
  });

  let classification = conversation.classification;
  let aiConfidence = null;
  let aiRationale = null;
  let suggestedNextAction = null;
  let suggestedReply = null;
  let objectionTopic = null;
  let outOfOfficeUntil = null;
  let classifiedAt = null;
  let cancelledFollowUpsCount = 0;
  let optedOut = false;

  if (payload.isBounce) {
    if (payload.gmailThreadId) {
      await prisma.outreachEmail.updateMany({
        where: { userId, gmailThreadId: payload.gmailThreadId, status: 'SENT' },
        data: {
          status: 'BOUNCED',
          deliveryStatus: 'BOUNCED',
          errorMessage: 'Delivery bounce detected in Gmail thread.',
        },
      });
    }
    classification = 'UNCLEAR';
    aiConfidence = 100;
    aiRationale = 'Inbound bounce / Delivery Status Notification detected.';
    suggestedNextAction = 'Verify or update recipient email address before further outreach.';
    classifiedAt = new Date();
  } else {
    if (payload.runAiClassification !== false) {
      const classifierFn = deps.classifyFn || classifyInboundReplyWithGemini;
      const historyMsgs = await prisma.conversationMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { sentAt: 'asc' },
      });
      const { analysis } = await classifierFn(
        {
          lead,
          company: lead.company,
          conversationMessages: historyMsgs,
          latestInboundMessage: inboundMsg,
        },
        deps.geminiDeps
      );

      classification = analysis.isOptOut ? 'UNSUBSCRIBE' : analysis.classification;
      aiConfidence = Math.round(analysis.confidence);
      aiRationale = analysis.rationale;
      suggestedNextAction = analysis.suggestedNextAction;
      suggestedReply = analysis.suggestedReply;
      objectionTopic = analysis.objectionTopic || null;
      outOfOfficeUntil = analysis.outOfOfficeReturnDate
        ? new Date(`${analysis.outOfOfficeReturnDate}T09:00:00Z`)
        : null;
      classifiedAt = new Date();

      const cancelReason =
        classification === 'OUT_OF_OFFICE'
          ? 'Prospect Out of Office — pause until return'
          : classification === 'OBJECTION'
            ? 'Objection raised — awaiting consultative human review'
            : 'Inbound prospect response received';

      cancelledFollowUpsCount = await cancelPendingFollowUpsForLead(
        userId,
        lead.id,
        cancelReason
      );

      if (analysis.isOptOut || classification === 'UNSUBSCRIBE') {
        optedOut = true;
        await optOutLeadById(userId, lead.id, 'Prospect opted out / unsubscribed via reply');
      } else if (classification === 'NOT_INTERESTED') {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            leadStatus: lead.leadStatus === 'SUPPRESSED' ? 'SUPPRESSED' : 'UNQUALIFIED',
            lastActivityAt: new Date(),
          },
        });
      } else if (INTERESTED_SET.has(classification)) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            leadStatus: classification === 'MEETING_REQUEST' ? 'MEETING' : 'INTERESTED',
            lastActivityAt: new Date(),
          },
        });
      } else if (['NEW', 'QUALIFIED'].includes(lead.leadStatus)) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            leadStatus: 'CONTACTED',
            lastActivityAt: new Date(),
          },
        });
      }
    } else {
      cancelledFollowUpsCount = await cancelPendingFollowUpsForLead(
        userId,
        lead.id,
        'Inbound prospect response received'
      );
    }
  }

  const updatedConversation = await prisma.conversation.update({
    where: { id: conversation.id },
    data: {
      ...(payload.gmailThreadId && !conversation.gmailThreadId
        ? { gmailThreadId: payload.gmailThreadId }
        : {}),
      classification,
      aiConfidence,
      aiRationale,
      suggestedNextAction,
      suggestedReply,
      objectionTopic,
      outOfOfficeUntil,
      classifiedAt,
      unread: true,
      lastMessageAt: inboundMsg.sentAt,
    },
    include: CONVERSATION_INCLUDE,
  });

  await recordActivity({
    userId,
    action: payload.isBounce ? 'Email bounce detected' : 'Inbound reply classified',
    description: payload.isBounce
      ? `Detected bounce for ${lead.firstName} ${lead.lastName}.`
      : `Classified reply from ${lead.firstName} ${lead.lastName} as ${classification} (${aiConfidence ?? 0}%). Cancelled ${cancelledFollowUpsCount} follow-up(s).`,
    entityType: 'Conversation',
    entityId: updatedConversation.id,
    status: payload.isBounce || optedOut ? 'WARNING' : INTERESTED_SET.has(classification) ? 'SUCCESS' : 'INFO',
    agentName: 'Reply Intelligence Engine',
    metadata: { classification, aiConfidence, optedOut, cancelledFollowUpsCount },
  });

  return {
    conversation: updatedConversation,
    message: inboundMsg,
    cancelledFollowUpsCount,
    optedOut,
    duplicate: false,
  };
}

export async function classifyConversationById(userId, id, deps = {}) {
  const conv = await prisma.conversation.findFirst({
    where: { id, userId },
    include: {
      lead: { include: { company: true } },
      messages: { orderBy: { sentAt: 'asc' } },
    },
  });
  if (!conv) {
    await assertOwnedRecord(prisma.conversation, id, userId, 'Conversation');
  }

  const latestInbound =
    [...conv.messages].reverse().find((m) => m.senderType === 'LEAD') ||
    conv.messages[conv.messages.length - 1];

  if (!latestInbound) {
    throw new AppError('Conversation has no messages to classify.', 400, 'NO_MESSAGES');
  }

  const classifierFn = deps.classifyFn || classifyInboundReplyWithGemini;
  const { analysis, modelUsed } = await classifierFn(
    {
      lead: conv.lead,
      company: conv.lead?.company,
      conversationMessages: conv.messages,
      latestInboundMessage: latestInbound,
    },
    deps.geminiDeps
  );

  const classification = analysis.isOptOut ? 'UNSUBSCRIBE' : analysis.classification;
  const outOfOfficeUntil = analysis.outOfOfficeReturnDate
    ? new Date(`${analysis.outOfOfficeReturnDate}T09:00:00Z`)
    : null;
  await cancelPendingFollowUpsForLead(userId, conv.leadId, `Reply classified: ${classification}`);

  if (analysis.isOptOut || classification === 'UNSUBSCRIBE') {
    await optOutLeadById(userId, conv.leadId, 'Opt-out detected during reply classification');
  } else if (classification === 'NOT_INTERESTED') {
    await prisma.lead.update({
      where: { id: conv.leadId },
      data: {
        leadStatus: conv.lead?.leadStatus === 'SUPPRESSED' ? 'SUPPRESSED' : 'UNQUALIFIED',
        lastActivityAt: new Date(),
      },
    });
  } else if (INTERESTED_SET.has(classification)) {
    await prisma.lead.update({
      where: { id: conv.leadId },
      data: {
        leadStatus: classification === 'MEETING_REQUEST' ? 'MEETING' : 'INTERESTED',
        lastActivityAt: new Date(),
      },
    });
  }

  const updated = await prisma.conversation.update({
    where: { id: conv.id },
    data: {
      classification,
      aiConfidence: Math.round(analysis.confidence),
      aiRationale: analysis.rationale,
      suggestedNextAction: analysis.suggestedNextAction,
      suggestedReply: analysis.suggestedReply,
      objectionTopic: analysis.objectionTopic || null,
      outOfOfficeUntil,
      classifiedAt: new Date(),
    },
    include: CONVERSATION_INCLUDE,
  });

  await recordActivity({
    userId,
    action: 'Reply reclassified',
    description: `AI classified conversation "${updated.subject}" as ${classification}.`,
    entityType: 'Conversation',
    entityId: updated.id,
    status: 'INFO',
    metadata: { modelUsed, classification },
  });

  return updated;
}

export async function syncGmailReplies(userId, deps = {}) {
  if (!deps.fetchRepliesFn) {
    const gmailStatus = await getGmailConnectionStatus(userId, {
      autoRefresh: true,
      ...(deps.gmailDeps || {}),
    });
    if (!gmailStatus.connected) {
      throw new AppError(
        gmailStatus.lastError || `Gmail sync unavailable (${gmailStatus.statusLabel}).`,
        gmailStatus.status === 'RECONNECTION_REQUIRED' || gmailStatus.status === 'EXPIRED' ? 401 : 400,
        gmailStatus.status === 'RECONNECTION_REQUIRED'
          ? 'GMAIL_RECONNECTION_REQUIRED'
          : gmailStatus.status === 'EXPIRED'
            ? 'GMAIL_AUTH_EXPIRED'
            : 'GMAIL_NOT_CONNECTED'
      );
    }
  }

  const sentThreads = await prisma.outreachEmail.findMany({
    where: {
      userId,
      gmailThreadId: { not: null },
      status: { in: ['SENT', 'BOUNCED'] },
    },
    select: { gmailThreadId: true, leadId: true, campaignId: true },
    orderBy: { sentAt: 'desc' },
    take: 50,
  });

  const threadIds = Array.from(new Set(sentThreads.map((t) => t.gmailThreadId).filter(Boolean)));
  if (threadIds.length === 0) {
    await prisma.gmailConnection
      .update({
        where: { userId },
        data: { lastSyncedAt: new Date(), lastError: null },
      })
      .catch(() => {});
    return { syncedCount: 0, bounceCount: 0, newReplies: [], threadsChecked: 0 };
  }

  const fetchFn = deps.fetchRepliesFn || fetchGmailThreadReplies;
  const { messages } = await fetchFn(userId, threadIds, deps.gmailDeps);

  const newReplies = [];
  let bounceCount = 0;

  for (const msg of messages) {
    const matchThread = sentThreads.find((t) => t.gmailThreadId === msg.gmailThreadId);
    const result = await ingestAndClassifyReply(
      userId,
      {
        leadId: matchThread?.leadId,
        campaignId: matchThread?.campaignId,
        fromEmail: extractEmailAddress(msg.from),
        senderName: msg.from,
        subject: msg.subject || '(Reply)',
        body: msg.body || '(Empty message)',
        gmailThreadId: msg.gmailThreadId,
        gmailMessageId: msg.gmailMessageId,
        isBounce: msg.isBounce,
        sentAt: msg.internalDate,
        runAiClassification: !msg.isBounce,
      },
      deps
    );
    if (!result.duplicate) {
      newReplies.push(result.conversation);
      if (msg.isBounce) bounceCount += 1;
    }
  }

  return {
    syncedCount: newReplies.length,
    bounceCount,
    newReplies,
    threadsChecked: threadIds.length,
  };
}

/**
 * Create a human-approval-gated OutreachEmail draft inside the same thread from an Inbox reply suggestion.
 * Never auto-sends replies; requires explicit Approve + Send in Outreach Queue.
 */
export async function createOutreachDraftFromConversation(userId, conversationId, { subject, body }) {
  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: { lead: { include: { company: true } } },
  });
  if (!conv) {
    await assertOwnedRecord(prisma.conversation, conversationId, userId, 'Conversation');
  }
  if (conv.lead?.optedOut || conv.lead?.leadStatus === 'SUPPRESSED') {
    throw new AppError(
      'Cannot create reply draft for an opted-out or suppressed lead.',
      400,
      'LEAD_OPTED_OUT'
    );
  }
  if (!conv.lead?.email) {
    throw new AppError(
      'Lead has no verified email address for reply outreach.',
      400,
      'MISSING_RECIPIENT_EMAIL'
    );
  }

  const draftSubject =
    subject || (conv.subject?.toLowerCase().startsWith('re:') ? conv.subject : `Re: ${conv.subject}`);

  const outreach = await prisma.outreachEmail.create({
    data: {
      userId,
      leadId: conv.leadId,
      campaignId: conv.campaignId,
      emailType: 'FOLLOW_UP',
      subject: draftSubject,
      body,
      recipientEmail: conv.lead.email,
      status: 'PENDING_APPROVAL',
      deliveryStatus: 'PENDING',
      aiGenerated: Boolean(conv.suggestedReply && body.trim() === conv.suggestedReply.trim()),
      gmailThreadId: conv.gmailThreadId || null,
    },
    include: {
      lead: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          company: { select: { id: true, name: true } },
        },
      },
      campaign: { select: { id: true, name: true } },
    },
  });

  await prisma.conversation.update({
    where: { id: conv.id },
    data: { unread: false },
  });

  await recordActivity({
    userId,
    action: 'Reply draft queued for approval',
    description: `Moved suggested reply for "${conv.subject}" to Outreach Approval Queue.`,
    entityType: 'OutreachEmail',
    entityId: outreach.id,
    status: 'INFO',
    agentName: 'Reply Intelligence Engine',
  });

  return { outreach };
}

/**
 * Schedule a deferred post-Out-of-Office follow-up draft requiring explicit approval.
 */
export async function rescheduleFollowUpAfterOof(
  userId,
  conversationId,
  { resumeDate, subject, message } = {}
) {
  const conv = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    include: { lead: { include: { company: true } } },
  });
  if (!conv) {
    await assertOwnedRecord(prisma.conversation, conversationId, userId, 'Conversation');
  }
  if (conv.lead?.optedOut || conv.lead?.leadStatus === 'SUPPRESSED') {
    throw new AppError('Lead is opted out / suppressed.', 400, 'LEAD_OPTED_OUT');
  }

  const defaultResume = conv.outOfOfficeUntil
    ? new Date(conv.outOfOfficeUntil.getTime() + 24 * 60 * 60 * 1000)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const scheduledAt = resumeDate ? new Date(resumeDate) : defaultResume;

  const existingSteps = await prisma.followUp.findMany({
    where: { userId, leadId: conv.leadId, campaignId: conv.campaignId || null },
    select: { sequenceNumber: true, status: true },
  });
  const activeStep = existingSteps.find((s) =>
    ['DUE_TODAY', 'UPCOMING', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED'].includes(s.status)
  );
  if (activeStep) {
    throw new AppError(
      'An active follow-up is already scheduled for this lead.',
      409,
      'DUPLICATE_FOLLOWUP'
    );
  }

  const nextSeq =
    existingSteps.reduce((max, s) => Math.max(max, s.sequenceNumber), 0) + 1;

  const nextSubject =
    subject || (conv.subject?.toLowerCase().startsWith('re:') ? conv.subject : `Re: ${conv.subject}`);
  const nextMessage =
    message ||
    `Hi ${conv.lead.firstName}, hope you had a smooth return to the office! Sharing a quick note in case now is a better time to connect on ${conv.lead.company?.name || 'your team'}'s automation goals. Let me know if you'd prefer I close the loop.`;

  const followUp = await prisma.followUp.create({
    data: {
      userId,
      leadId: conv.leadId,
      campaignId: conv.campaignId || null,
      sequenceNumber: nextSeq,
      intervalDays: 7,
      scheduledAt,
      status: 'PENDING_APPROVAL',
      subject: nextSubject,
      message: nextMessage,
      aiGenerated: false,
    },
    include: {
      lead: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          optedOut: true,
          company: { select: { id: true, name: true } },
        },
      },
      campaign: { select: { id: true, name: true } },
    },
  });

  if (conv.lead?.email) {
    await prisma.outreachEmail.create({
      data: {
        userId,
        leadId: conv.leadId,
        campaignId: conv.campaignId || null,
        followUpId: followUp.id,
        emailType: 'FOLLOW_UP',
        subject: nextSubject,
        body: nextMessage,
        recipientEmail: conv.lead.email,
        status: 'PENDING_APPROVAL',
        deliveryStatus: 'PENDING',
        scheduledAt,
        gmailThreadId: conv.gmailThreadId || null,
      },
    });
  }

  await recordActivity({
    userId,
    action: 'Post-OOO follow-up scheduled',
    description: `Scheduled follow-up #${nextSeq} for ${conv.lead.firstName} ${conv.lead.lastName} on ${scheduledAt.toISOString().slice(0, 10)}.`,
    entityType: 'FollowUp',
    entityId: followUp.id,
    status: 'INFO',
    agentName: 'Follow-up Engine',
  });

  return { followUp };
}
