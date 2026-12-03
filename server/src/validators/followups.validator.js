import { z } from 'zod';

export const followUpStatusEnum = z.enum([
  'DUE_TODAY',
  'UPCOMING',
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
]);

export const createFollowUpSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  campaignId: z.string().trim().min(1).optional().nullable(),
  sequenceNumber: z.coerce.number().int().min(1).max(20).optional(),
  scheduledAt: z.string().min(1, 'scheduledAt is required.'),
  status: followUpStatusEnum.optional(),
  subject: z.string().trim().max(300).optional().nullable(),
  message: z.string().trim().min(1, 'Message is required.').max(5000),
});

export const updateFollowUpSchema = z.object({
  sequenceNumber: z.coerce.number().int().min(1).max(20).optional(),
  scheduledAt: z.string().min(1).optional(),
  status: followUpStatusEnum.optional(),
  subject: z.string().trim().max(300).optional().nullable(),
  message: z.string().trim().min(1).max(5000).optional(),
});
