import { z } from 'zod';

export const replyClassificationEnum = z.enum([
  'INTERESTED',
  'MEETING_REQUEST',
  'PRICING_INQUIRY',
  'INFORMATION_REQUEST',
  'NEEDS_MORE_INFO',
  'OBJECTION',
  'NOT_INTERESTED',
  'UNSUBSCRIBE',
  'OUT_OF_OFFICE',
  'UNCLEAR',
]);

export const updateConversationSchema = z.object({
  unread: z.boolean().optional(),
  status: z.enum(['OPEN', 'ARCHIVED']).optional(),
});

export const createMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message body cannot be empty.').max(10000),
  subject: z.string().trim().max(300).optional(),
});

export const ingestReplySchema = z.object({
  leadId: z.string().trim().min(1).optional(),
  conversationId: z.string().trim().min(1).optional(),
  campaignId: z.string().trim().min(1).optional().nullable(),
  fromEmail: z.string().trim().email().optional(),
  senderName: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(1, 'Subject is required.').max(300),
  body: z.string().trim().min(1, 'Message body is required.').max(15000),
  gmailThreadId: z.string().trim().max(200).optional().nullable(),
  gmailMessageId: z.string().trim().max(200).optional().nullable(),
  isBounce: z.boolean().optional().default(false),
  runAiClassification: z.boolean().optional().default(true),
});

export const draftReplyFromConversationSchema = z.object({
  subject: z.string().trim().min(1).max(300).optional(),
  body: z.string().trim().min(1, 'Draft reply body is required.').max(10000),
});

export const rescheduleOooFollowUpSchema = z.object({
  resumeDate: z.string().min(1).optional(),
  subject: z.string().trim().min(1).max(300).optional(),
  message: z.string().trim().min(1).max(5000).optional(),
});

const cleanText = (max = 800) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/<[^>]*>/g, '').trim().slice(0, max));

export const geminiReplyClassificationSchema = z.object({
  classification: z.enum([
    'INTERESTED',
    'NOT_INTERESTED',
    'MEETING_REQUEST',
    'NEEDS_MORE_INFO',
    'OBJECTION',
    'OUT_OF_OFFICE',
    'UNCLEAR',
  ]),
  confidence: z.number().min(0).max(100),
  rationale: cleanText(1000),
  suggestedNextAction: cleanText(500),
  suggestedReply: cleanText(3000),
  objectionTopic: cleanText(200).optional().nullable().default(null),
  outOfOfficeReturnDate: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => {
      if (!v) return null;
      return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
    }),
  isOptOut: z.boolean().default(false),
});
