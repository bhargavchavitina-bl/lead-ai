import { z } from 'zod';

export const campaignStatusEnum = z.enum(['DRAFT', 'READY', 'ACTIVE', 'PAUSED', 'COMPLETED']);

export const createCampaignSchema = z.object({
  name: z.string().trim().min(2, 'Campaign name is required.').max(140),
  description: z.string().trim().max(2000).optional().nullable(),
  targetIndustry: z.string().trim().max(120).optional().nullable(),
  targetCountry: z.string().trim().max(100).optional().nullable(),
  companySize: z.string().trim().max(80).optional().nullable(),
  minimumLeadScore: z.coerce.number().int().min(0).max(100).optional(),
  dailyEmailLimit: z.coerce.number().int().min(1).max(500).optional(),
  goal: z.string().trim().max(500).optional().nullable(),
  emailTone: z.string().trim().max(80).optional(),
  followUpCount: z.coerce.number().int().min(0).max(10).optional(),
  followUpDelayDays: z.coerce.number().int().min(1).max(60).optional(),
  status: campaignStatusEnum.optional(),
});

export const updateCampaignSchema = createCampaignSchema.partial();
