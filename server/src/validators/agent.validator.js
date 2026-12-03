import { z } from 'zod';

export const updateAgentConfigSchema = z.object({
  agentName: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['IDLE', 'RUNNING', 'PAUSED', 'STOPPED']).optional(),
  goal: z.string().trim().min(2).max(1000).optional(),
  targetIndustry: z.string().trim().min(1).max(200).optional(),
  targetCountry: z.string().trim().min(1).max(200).optional(),
  companySize: z.string().trim().min(1).max(100).optional(),
  targetCustomerProfile: z.string().trim().min(1).max(1000).optional(),
  servicesOffered: z.string().trim().min(1).max(1000).optional(),
  targetLeadCount: z.coerce.number().int().min(1).max(1000).optional(),
  researchAutonomy: z.string().trim().min(1).max(100).optional(),
  qualificationAutonomy: z.string().trim().min(1).max(100).optional(),
  emailGenerationAutonomy: z.string().trim().min(1).max(100).optional(),
  emailSendingApproval: z.string().trim().min(1).max(100).optional(),
  followUpAutonomy: z.string().trim().min(1).max(100).optional(),
  replyHandlingAutonomy: z.string().trim().min(1).max(100).optional(),
  dailyLeadLimit: z.coerce.number().int().min(1).max(1000).optional(),
  dailyEmailLimit: z.coerce.number().int().min(1).max(1000).optional(),
  maximumFollowUps: z.coerce.number().int().min(0).max(20).optional(),
  minimumLeadScore: z.coerce.number().int().min(0).max(100).optional(),
  workingHours: z
    .object({
      start: z.string().trim().min(4).max(10),
      end: z.string().trim().min(4).max(10),
    })
    .optional(),
});
