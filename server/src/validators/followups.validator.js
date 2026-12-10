import { z } from 'zod';

export const followUpStatusEnum = z.enum([
  'DUE_TODAY',
  'UPCOMING',
  'PENDING_APPROVAL',
  'APPROVED',
  'SCHEDULED',
  'COMPLETED',
  'CANCELLED',
]);

export const createFollowUpSchema = z.object({
  leadId: z.string().trim().min(1, 'leadId is required.'),
  campaignId: z.string().trim().min(1).optional().nullable(),
  sequenceNumber: z.coerce.number().int().min(1).max(20).optional(),
  intervalDays: z.coerce.number().int().min(0).max(60).optional(),
  scheduledAt: z.string().min(1, 'scheduledAt is required.'),
  status: followUpStatusEnum.optional(),
  subject: z.string().trim().max(300).optional().nullable(),
  message: z.string().trim().min(1, 'Message is required.').max(5000),
});

export const updateFollowUpSchema = z.object({
  sequenceNumber: z.coerce.number().int().min(1).max(20).optional(),
  intervalDays: z.coerce.number().int().min(1).max(60).optional(),
  scheduledAt: z.string().min(1).optional(),
  status: followUpStatusEnum.optional(),
  subject: z.string().trim().max(300).optional().nullable(),
  message: z.string().trim().min(1).max(5000).optional(),
});

export const scheduleUnrepliedFollowUpsSchema = z.object({
  campaignId: z.string().trim().min(1).optional().nullable(),
  intervalDays: z.coerce.number().int().min(0).max(60).optional().default(3),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
  generateWithAi: z.boolean().optional().default(true),
});

export const approveFollowUpSchema = z.object({
  subject: z.string().trim().min(1).max(300).optional(),
  message: z.string().trim().min(1).max(5000).optional(),
  scheduledAt: z.string().datetime().optional().nullable(),
});
