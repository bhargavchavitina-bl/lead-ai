import { z } from 'zod';

export const outreachStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'SENT',
  'BOUNCED',
  'FAILED',
]);

export const outreachEmailTypeEnum = z.enum(['INITIAL', 'FOLLOW_UP']);

export const createOutreachSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  campaignId: z.string().trim().min(1).optional().nullable(),
  followUpId: z.string().trim().min(1).optional().nullable(),
  emailType: outreachEmailTypeEnum.optional(),
  subject: z.string().trim().min(1, 'Subject is required.').max(300),
  body: z.string().trim().min(1, 'Body is required.').max(10000),
  recipientEmail: z.string().trim().email('Valid recipient email is required.'),
  status: outreachStatusEnum.optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
});

export const updateOutreachSchema = z.object({
  subject: z.string().trim().min(1).max(300).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  recipientEmail: z.string().trim().email().optional(),
  status: outreachStatusEnum.optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
  sentAt: z.string().datetime().optional().nullable(),
});

export const generateOutreachSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  campaignId: z.string().trim().min(1).optional().nullable(),
  emailType: outreachEmailTypeEnum.optional().default('INITIAL'),
  followUpNumber: z.coerce.number().int().min(1).max(20).optional().default(1),
  tone: z.string().trim().max(80).optional(),
  customInstructions: z.string().trim().max(800).optional(),
});

export const approveOutreachSchema = z.object({
  subject: z.string().trim().min(1).max(300).optional(),
  body: z.string().trim().min(1).max(10000).optional(),
  recipientEmail: z.string().trim().email().optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
});

export const rejectOutreachSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable(),
});

const cleanText = (max = 800) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/<[^>]*>/g, '').trim().slice(0, max));

export const geminiOutreachEmailSchema = z.object({
  subject: cleanText(240).refine((v) => v.length >= 3, 'Subject cannot be empty'),
  body: z
    .string()
    .trim()
    .transform((v) => v.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '').trim().slice(0, 8000))
    .refine((v) => v.length >= 20, 'Body cannot be empty'),
  verifiedFactsUsed: z
    .array(
      z.object({
        fact: cleanText(400),
        source: cleanText(250),
      })
    )
    .default([])
    .transform((arr) => arr.slice(0, 10)),
  assumptionsUsed: z
    .array(cleanText(400))
    .default([])
    .transform((arr) => arr.slice(0, 8)),
  personalizationNotes: cleanText(600).default(''),
});
