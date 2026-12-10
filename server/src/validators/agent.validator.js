import { z } from 'zod';

export const agentAutonomyModeEnum = z.enum([
  'AUTONOMOUS',
  'APPROVAL_REQUIRED',
  'DRAFT_ONLY',
  'MANUAL_ONLY',
  'DISABLED',
]);

export const updateAgentConfigSchema = z.object({
  agentName: z.string().trim().min(2).max(120).optional(),
  status: z.enum(['IDLE', 'RUNNING', 'PAUSED', 'STOPPED']).optional(),
  autonomyLevel: agentAutonomyModeEnum.optional(),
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
  dailyAiCallLimit: z.coerce.number().int().min(1).max(1000).optional(),
  dailyActionLimit: z.coerce.number().int().min(1).max(2000).optional(),
  dailyTokenBudget: z.coerce.number().int().min(1000).max(5000000).optional(),
  autoResearchEnabled: z.boolean().optional(),
  autoQualifyEnabled: z.boolean().optional(),
  autoCampaignAssign: z.boolean().optional(),
  autoGenerateOutreach: z.boolean().optional(),
  autoSendApprovedOnly: z.boolean().optional(),
  requireHumanApprovalForSend: z.boolean().optional(),
  maxRetryAttempts: z.coerce.number().int().min(1).max(10).optional(),
  pauseOnErrorStreak: z.coerce.number().int().min(1).max(50).optional(),
  maximumFollowUps: z.coerce.number().int().min(0).max(20).optional(),
  minimumLeadScore: z.coerce.number().int().min(0).max(100).optional(),
  workingHours: z
    .object({
      start: z.string().trim().min(4).max(10),
      end: z.string().trim().min(4).max(10),
    })
    .optional(),
});

export const agentLifecycleSchema = z.object({
  action: z.enum(['START', 'RESUME', 'PAUSE', 'STOP', 'IDLE', 'RESET_ERRORS']),
});

export const triggerAgentRunSchema = z.object({
  campaignId: z.string().trim().min(1).optional().nullable(),
  maxTasks: z.coerce.number().int().min(1).max(25).optional().default(10),
  includeDiscovery: z.boolean().optional().default(false),
  dryRun: z.boolean().optional().default(false),
  discoveryCriteria: z
    .object({
      industry: z.string().trim().min(2).max(200).optional(),
      location: z.string().trim().max(200).optional().nullable(),
      companySize: z.string().trim().max(100).optional().nullable(),
      keywords: z.string().trim().max(300).optional().nullable(),
      targetUrls: z.union([z.array(z.string()), z.string()]).optional(),
      maxResults: z.coerce.number().int().min(1).max(10).optional(),
    })
    .optional(),
});
