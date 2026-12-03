import { prisma } from '../db/prisma.js';
import { assertOwnedRecord } from '../utils/ownership.js';
import { recordActivity } from './activity.service.js';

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
    include: {
      lead: {
        include: { company: true },
      },
      campaign: { select: { id: true, name: true } },
      messages: { orderBy: { sentAt: 'asc' } },
    },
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
    include: {
      lead: { include: { company: true } },
      campaign: { select: { id: true, name: true } },
      messages: { orderBy: { sentAt: 'asc' } },
    },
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
    action: 'Reply logged',
    description: `Saved reply message in conversation "${conv.subject}".`,
    entityType: 'Conversation',
    entityId: conv.id,
    status: 'INFO',
  });

  return message;
}
