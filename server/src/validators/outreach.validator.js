import { z } from 'zod';

export const outreachStatusEnum = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'SCHEDULED',
  'SENT',
  'FAILED',
]);

export const createOutreachSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  campaignId: z.string().trim().min(1).optional().nullable(),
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
